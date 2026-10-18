package cn.skylog.util;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Optional;

/**
 * 后端 EXIF 拍摄时间解析（零依赖）
 *
 * <p>为什么前端已经解析过一次、后端还要再解析一遍：</p>
 * <ul>
 *   <li>前端解析失败时（照片被平台压缩、格式被转存、浏览器读不到 APP1 段），
 *       后端仍有机会从原始文件里读回来；</li>
 *   <li>后端是最终数据的把关方，不宜完全信任客户端上报的字段。</li>
 * </ul>
 *
 * <p>优先级：{@code DateTimeOriginal} &gt; {@code DateTimeDigitized} &gt; {@code DateTime}。
 * 任何异常都返回空，绝不影响上传主流程。</p>
 */
public final class ExifReader {

    private static final Logger log = LoggerFactory.getLogger(ExifReader.class);

    /** EXIF 日期用冒号分隔：2024:07:15 18:32:10 */
    private static final DateTimeFormatter EXIF_DATE =
            DateTimeFormatter.ofPattern("yyyy:MM:dd HH:mm:ss");

    private static final int TAG_DATETIME = 0x0132;
    private static final int TAG_DATETIME_ORIGINAL = 0x9003;
    private static final int TAG_DATETIME_DIGITIZED = 0x9004;
    private static final int TAG_EXIF_IFD_POINTER = 0x8769;

    /** TIFF 字段类型 -> 单个值占用的字节数，索引即类型号 */
    private static final int[] TYPE_SIZE = {0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8};

    private ExifReader() {
    }

    /** 从输入流解析拍摄时间 */
    public static Optional<LocalDateTime> readShootTime(InputStream in) {
        if (in == null) {
            return Optional.empty();
        }
        try {
            return readShootTime(in.readAllBytes());
        } catch (Exception e) {
            log.debug("读取 EXIF 失败，忽略: {}", e.toString());
            return Optional.empty();
        }
    }

    /** 从 JPEG 字节数组解析拍摄时间 */
    public static Optional<LocalDateTime> readShootTime(byte[] bytes) {
        try {
            // JPEG 段标记固定是大端序，不能按 TIFF 的字节序去读
            if (bytes == null || bytes.length < 8 || readBE16(bytes, 0) != 0xFFD8) {
                return Optional.empty();
            }
            int tiffStart = findTiffStart(bytes);
            if (tiffStart < 0) {
                return Optional.empty();
            }
            String raw = readTiffTags(bytes, tiffStart);
            if (raw == null || raw.isBlank()) {
                return Optional.empty();
            }
            return Optional.of(LocalDateTime.parse(raw.trim(), EXIF_DATE));
        } catch (Exception e) {
            // EXIF 缺失或格式异常都很常见，不该影响上传
            log.debug("解析 EXIF 拍摄时间失败: {}", e.toString());
            return Optional.empty();
        }
    }

    /** 扫描 JPEG 段，定位 APP1 中 TIFF 头的起始偏移，找不到返回 -1 */
    private static int findTiffStart(byte[] b) {
        int offset = 2;
        while (offset + 4 <= b.length) {
            // JPEG 的段标记（marker）与段长度一律是大端序，
            // 只有进了 TIFF 块之后才按 TIFF 头声明的字节序解析
            int marker = readBE16(b, offset);
            if (marker == 0xFFFF) {
                offset++;
                continue;
            }
            // 进入图像压缩数据，之后不会再有 EXIF
            if (marker == 0xFFDA || marker == 0xFFD9) {
                return -1;
            }
            if (marker == 0xFFE1
                    && offset + 10 <= b.length
                    && b[offset + 4] == 'E' && b[offset + 5] == 'x'
                    && b[offset + 6] == 'i' && b[offset + 7] == 'f'
                    && readBE16(b, offset + 8) == 0) {
                return offset + 10;
            }
            int length = readBE16(b, offset + 2);
            if (length < 2) {
                return -1;
            }
            offset += 2 + length;
        }
        return -1;
    }

    /** 遍历 IFD0 与 Exif 子 IFD，按优先级返回拍摄时间字符串 */
    private static String readTiffTags(byte[] b, int tiffStart) {
        // TIFF 头的字节序标记是两个字符：II=小端，MM=大端
        if (tiffStart + 2 > b.length) {
            return null;
        }
        boolean little;
        if (b[tiffStart] == 'I' && b[tiffStart + 1] == 'I') {
            little = true;
        } else if (b[tiffStart] == 'M' && b[tiffStart + 1] == 'M') {
            little = false;
        } else {
            return null;
        }
        if (u16(b, tiffStart + 2, little) != 42) {
            return null;
        }

        String[] found = new String[3]; // [0]Original [1]Digitized [2]DateTime
        int ifd0Start = tiffStart + (int) u32(b, tiffStart + 4, little);

        // 先读 IFD0，从中取出 Exif 子 IFD 的偏移
        int exifIfdOffset = readIfd(b, ifd0Start, tiffStart, little, found);
        if (exifIfdOffset > 0) {
            readIfd(b, tiffStart + exifIfdOffset, tiffStart, little, found);
        }

        for (String s : found) {
            if (s != null && !s.isBlank()) {
                return s;
            }
        }
        return null;
    }

    /**
     * 读取一个 IFD，把命中的时间标签写进 found
     *
     * @return 若该 IFD 含 Exif 子 IFD 指针则返回其偏移，否则返回 -1
     */
    private static int readIfd(byte[] b, int ifdStart, int tiffStart, boolean little, String[] found) {
        if (ifdStart < 0 || ifdStart + 2 > b.length) {
            return -1;
        }
        int count = u16(b, ifdStart, little);
        int p = ifdStart + 2;
        int exifIfdOffset = -1;

        for (int i = 0; i < count; i++, p += 12) {
            if (p + 12 > b.length) {
                break;
            }
            int tag = u16(b, p, little);
            int type = u16(b, p + 2, little);
            long num = u32(b, p + 4, little);
            int unit = (type >= 0 && type < TYPE_SIZE.length) ? TYPE_SIZE[type] : 0;
            int size = unit * (int) num;
            // 值超过 4 字节时，字段区里存的是它在 TIFF 块内的偏移
            int valueAt = size > 4 ? tiffStart + (int) u32(b, p + 8, little) : p + 8;

            switch (tag) {
                case TAG_EXIF_IFD_POINTER -> exifIfdOffset = (int) u32(b, p + 8, little);
                case TAG_DATETIME_ORIGINAL -> found[0] = readAscii(b, valueAt, (int) num);
                case TAG_DATETIME_DIGITIZED -> found[1] = readAscii(b, valueAt, (int) num);
                case TAG_DATETIME -> found[2] = readAscii(b, valueAt, (int) num);
                default -> { }
            }
        }
        return exifIfdOffset;
    }

    /** 读取以 \0 结尾的 ASCII 值 */
    private static String readAscii(byte[] b, int offset, int maxLen) {
        if (offset < 0 || offset >= b.length) {
            return null;
        }
        int limit = Math.min(offset + maxLen, b.length);
        int end = offset;
        while (end < limit && b[end] != 0) {
            end++;
        }
        return new String(b, offset, end - offset, StandardCharsets.US_ASCII);
    }

    /**
     * 读大端 16 位无符号数（JPEG 段标记、段长度都用这个）
     */
    private static int readBE16(byte[] b, int p) {
        if (p < 0 || p + 1 >= b.length) {
            return -1;
        }
        return ((b[p] & 0xFF) << 8) | (b[p + 1] & 0xFF);
    }

    /** 按 TIFF 声明的字节序读 16 位 */
    private static int u16(byte[] b, int p, boolean little) {
        if (p < 0 || p + 1 >= b.length) {
            return -1;
        }
        return little
                ? ((b[p] & 0xFF) | (b[p + 1] << 8))
                : ((b[p] << 8) | (b[p + 1] & 0xFF));
    }

    private static long u32(byte[] b, int p, boolean little) {
        if (p < 0 || p + 3 >= b.length) {
            return -1L;
        }
        return little
                ? ((long) (b[p] & 0xFF) | ((long) (b[p + 1] & 0xFF) << 8)
                | ((long) (b[p + 2] & 0xFF) << 16) | ((long) (b[p + 3] & 0xFF) << 24))
                : (((long) (b[p] & 0xFF) << 24) | ((long) (b[p + 1] & 0xFF) << 16)
                | ((long) (b[p + 2] & 0xFF) << 8) | ((long) (b[p + 3] & 0xFF)));
    }
}
