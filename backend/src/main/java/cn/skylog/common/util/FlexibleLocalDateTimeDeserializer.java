package cn.skylog.common.util;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.deser.std.StdDeserializer;

import java.io.IOException;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;

/**
 * 兼容两种 shootTime 格式（T07）
 *
 * <p>前端 el-date-picker / EXIF 解析产出 "yyyy-MM-dd HH:mm:ss"（空格分隔），
 * 而 Jackson + JavaTimeModule 默认只接受 ISO "yyyy-MM-dd'T'HH:mm:ss"。
 * 这里统一兼容两者，避免真实前端上传 500。</p>
 */
public class FlexibleLocalDateTimeDeserializer extends StdDeserializer<LocalDateTime> {

    private static final DateTimeFormatter SPACE = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private static final DateTimeFormatter SPACE_MINUTE = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

    public FlexibleLocalDateTimeDeserializer() {
        super(LocalDateTime.class);
    }

    @Override
    public LocalDateTime deserialize(JsonParser p, DeserializationContext ctx) throws IOException {
        String value = p.getValueAsString();
        if (value == null || value.isBlank()) return null;
        String v = value.trim();
        try {
            return LocalDateTime.parse(v); // ISO: 2025-06-21T18:30:00
        } catch (DateTimeParseException ignored) {
            // 继续尝试空格分隔格式
        }
        try {
            return LocalDateTime.parse(v, SPACE);
        } catch (DateTimeParseException ignored) {
            // 继续尝试无秒格式
        }
        try {
            return LocalDateTime.parse(v, SPACE_MINUTE);
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("拍摄时间格式不正确: " + value
                    + "（支持 yyyy-MM-dd HH:mm:ss 或 ISO 格式）", e);
        }
    }
}
