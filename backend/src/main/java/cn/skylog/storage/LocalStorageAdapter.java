package cn.skylog.storage;

import cn.skylog.common.exception.BusinessException;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

/**
 * 本地磁盘存储适配器（T07 默认实现）
 *
 * <p>写入 {@code sky.upload.dir}（默认 backend/uploads），
 * 通过 Spring 静态资源映射以 /uploads/** 对外暴露。</p>
 */
@Slf4j
@Component
public class LocalStorageAdapter implements StorageService {

    private static final Set<String> ALLOWED_EXT = Set.of("jpg", "jpeg", "png", "webp");
    private static final long MAX_BYTES = 12 * 1024 * 1024; // 单文件硬上限（与 multipart 10MB 配合）

    @Value("${sky.upload.dir:./uploads/}")
    private String uploadDir;

    private Path root;

    @PostConstruct
    public void init() {
        this.root = Paths.get(uploadDir).toAbsolutePath().normalize();
        try {
            Files.createDirectories(root);
            log.info("本地存储目录就绪: {}", root);
        } catch (IOException e) {
            throw new IllegalStateException("无法创建上传目录: " + root, e);
        }
    }

    @Override
    public String store(MultipartFile file, String subDir) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException(400, "请选择要上传的照片");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new BusinessException(413, "图片超过 " + (MAX_BYTES / 1024 / 1024)
                    + "MB 上限，请先压缩后再上传");
        }
        String original = file.getOriginalFilename();
        String ext = original != null && original.contains(".")
                ? original.substring(original.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT) : "jpg";
        if (!ALLOWED_EXT.contains(ext)) {
            throw new BusinessException(400, "仅支持 JPG / PNG / WebP 格式，当前为 ." + ext);
        }
        try {
            Path dir = root;
            if (subDir != null && !subDir.isBlank()) {
                dir = root.resolve(subDir.replaceAll("[^a-zA-Z0-9/_-]", "_")).normalize();
                if (!dir.startsWith(root)) throw new BusinessException(400, "非法存储路径");
                Files.createDirectories(dir);
            }
            String filename = UUID.randomUUID().toString().replace("-", "") + "." + ext;
            Path dest = dir.resolve(filename);
            file.transferTo(dest.toFile());
            String rel = "/" + root.relativize(dest).toString().replace('\\', '/');
            return "/uploads" + rel;
        } catch (IOException e) {
            log.error("文件保存失败", e);
            throw new BusinessException(500, "图片保存失败，请稍后重试");
        }
    }

    @Override
    public boolean remove(String url) {
        if (url == null || !url.startsWith("/uploads/")) return false;
        try {
            Path p = root.resolve(url.substring("/uploads/".length())).normalize();
            if (!p.startsWith(root)) return false;
            return Files.deleteIfExists(p);
        } catch (IOException e) {
            log.warn("删除文件失败: {}", url, e);
            return false;
        }
    }

    @Override
    public String backendName() {
        return "local:" + root;
    }
}
