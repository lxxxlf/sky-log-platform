package cn.skylog.controller;

import cn.skylog.common.result.Result;
import cn.skylog.common.util.JwtUtil;
import cn.skylog.dto.CreateRecordDTO;
import cn.skylog.dto.RecordQuery;
import cn.skylog.entity.SkyRecord;
import cn.skylog.service.RecordService;
import cn.skylog.util.ExifReader;
import cn.skylog.vo.PageResult;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * 天空记录接口
 *
 * <p>上传采用 multipart 方式：文件 + JSON 元数据分开提交，
 * 避免大图片与表单字段互相干扰。</p>
 */
@Slf4j
@Tag(name = "02-天空记录")
@RestController
@RequestMapping("/api/records")
@RequiredArgsConstructor
public class RecordController {

    private final RecordService recordService;
    private final JwtUtil jwtUtil;
    /** Spring 配置的 ObjectMapper，已注册 JavaTimeModule，能解析 LocalDateTime */
    private final com.fasterxml.jackson.databind.ObjectMapper objectMapper;

    @Value("${sky.upload.dir}")
    private String uploadDir;

    @Operation(summary = "分页查询天空记录")
    @GetMapping
    public Result<PageResult<SkyRecord>> page(@RequestHeader(value = "Authorization", required = false) String header,
                                              RecordQuery query) {
        Long userId = jwtUtil.requireUserId(header);
        return Result.success(recordService.page(query, userId));
    }

    @Operation(summary = "游标分页查询（瀑布流无限滚动，T06）")
    @GetMapping("/cursor")
    public Result<cn.skylog.vo.CursorPageVO<SkyRecord>> cursor(
            @RequestHeader(value = "Authorization", required = false) String header,
            RecordQuery query,
            @RequestParam(value = "cursor", required = false) String cursor) {
        Long userId = jwtUtil.requireUserId(header);
        return Result.success(recordService.cursorPage(query, userId, cursor));
    }

    @Operation(summary = "记录详情")
    @GetMapping("/{id}")
    public Result<SkyRecord> detail(@PathVariable Long id,
                                    @RequestHeader(value = "Authorization", required = false) String header) {
        Long userId = jwtUtil.requireUserId(header);
        return Result.success(recordService.detail(id, userId));
    }

    @Operation(summary = "上传天空照片（自动绑定气象数据）")
    @PostMapping
    public Result<SkyRecord> create(@RequestHeader(value = "Authorization", required = false) String header,
                                    @RequestParam("file") MultipartFile file,
                                    @RequestParam(value = "meta", required = false) String metaJson) {
        Long userId = jwtUtil.requireUserId(header);
        if (file == null || file.isEmpty()) {
            return Result.error("请选择要上传的照片");
        }
        CreateRecordDTO dto = parseMeta(metaJson);
        // 兜底：前端已解析过一次 EXIF，但照片被平台压缩/转存时前端可能读不到，
        // 这里从原始文件再取一次拍摄时间，避免只能手动补录
        fillShootTimeFromExif(dto, file);
        String imageUrl = saveFile(file);
        SkyRecord record = recordService.createRecord(dto, userId, imageUrl);

        String msg = "FAIL".equals(record.getFetchStatus())
                ? "记录已保存，但气象数据自动获取失败，可在列表中重试"
                : "记录保存成功，气象数据已绑定";
        return Result.success(msg, record);
    }

    /**
     * 仅创建记录不传文件（用于 EXIF 已有图片 URL 或演示场景）
     */
    @PostMapping("/json")
    public Result<SkyRecord> createJson(@RequestHeader(value = "Authorization", required = false) String header,
                                        @RequestBody CreateRecordDTO dto,
                                        @RequestParam(defaultValue = "/uploads/demo.jpg") String imageUrl) {
        Long userId = jwtUtil.requireUserId(header);
        return Result.success("记录保存成功", recordService.createRecord(dto, userId, imageUrl));
    }

    @Operation(summary = "编辑记录")
    @PutMapping("/{id}")
    public Result<Void> update(@PathVariable Long id,
                               @RequestHeader(value = "Authorization", required = false) String header,
                               @RequestBody CreateRecordDTO dto) {
        Long userId = jwtUtil.requireUserId(header);
        recordService.update(id, userId, dto);
        return Result.success("更新成功", null);
    }

    @Operation(summary = "删除记录")
    @DeleteMapping("/{id}")
    public Result<Void> delete(@PathVariable Long id,
                               @RequestHeader(value = "Authorization", required = false) String header) {
        Long userId = jwtUtil.requireUserId(header);
        recordService.delete(id, userId);
        return Result.success("删除成功", null);
    }

    @Operation(summary = "气象数据获取失败后重试")
    @PostMapping("/{id}/refetch-weather")
    public Result<SkyRecord> refetch(@PathVariable Long id,
                                     @RequestHeader(value = "Authorization", required = false) String header) {
        Long userId = jwtUtil.requireUserId(header);
        return Result.success("气象数据已重新获取", recordService.refetchWeather(id, userId));
    }

    @Operation(summary = "点赞")
    @PostMapping("/{id}/like")
    public Result<Map<String, Object>> like(@PathVariable Long id,
                                            @RequestHeader(value = "Authorization", required = false) String header) {
        jwtUtil.requireUserId(header);
        return Result.success(recordService.toggleLike(id));
    }

    @Operation(summary = "时间轴相册（按年月聚合）")
    @GetMapping("/timeline")
    public Result<List<Map<String, Object>>> timeline(@RequestHeader(value = "Authorization", required = false) String header) {
        Long userId = jwtUtil.requireUserId(header);
        return Result.success(recordService.timeline(userId));
    }

    @Operation(summary = "打卡热力图数据")
    @GetMapping("/checkin-map")
    public Result<List<Map<String, Object>>> checkin(@RequestHeader(value = "Authorization", required = false) String header) {
        Long userId = jwtUtil.requireUserId(header);
        return Result.success(recordService.checkinMap(userId));
    }

    // ---------------- 内部方法 ----------------

    @Operation(summary = "相关性分析散点（云量 / 指数 / 温度）")
    @GetMapping("/scatter")
    public Result<List<Map<String, Object>>> scatter(@RequestHeader(value = "Authorization", required = false) String header) {
        Long userId = jwtUtil.requireUserId(header);
        List<SkyRecord> records = recordService.scatterData(userId);
        return Result.success(records.stream().map(r -> {
            Map<String, Object> m = new java.util.LinkedHashMap<>();
            m.put("id", r.getId());
            m.put("title", r.getTitle());
            m.put("cityName", r.getCityName());
            m.put("cloudCover", r.getCloudCover());
            m.put("temperature", r.getTemperature());
            m.put("humidity", r.getHumidity());
            m.put("sunsetScore", r.getSunsetScore());
            m.put("shootTime", r.getShootTime());
            return m;
        }).toList());
    }

    @Operation(summary = "天空广场公开流")
    @GetMapping("/square")
    public Result<PageResult<SkyRecord>> square(@RequestHeader(value = "Authorization", required = false) String header,
                                                @RequestParam(defaultValue = "latest") String sort,
                                                @RequestParam(defaultValue = "1") Integer page,
                                                @RequestParam(defaultValue = "12") Integer size) {
        Long userId = jwtUtil.requireUserId(header);
        return Result.success(recordService.square(sort, userId, page, size));
    }

    @Operation(summary = "广场精选")
    @GetMapping("/featured")
    public Result<List<SkyRecord>> featured(@RequestHeader(value = "Authorization", required = false) String header,
                                            @RequestParam(defaultValue = "6") Integer limit) {
        Long userId = jwtUtil.requireUserId(header);
        return Result.success(recordService.featured(userId, limit));
    }

    /**
     * 解析上传时附带的 JSON 元数据
     *
     * <p>注意：必须用 Spring 容器里配置好的 ObjectMapper（已注册 JavaTimeModule），
     * 直接 new ObjectMapper() 无法解析 LocalDateTime 字段（如 shootTime），
     * 会导致整个 meta 被丢弃、记录只有文件名没有其他信息。</p>
     *
     * <p>这里刻意不把 shootTime 兜底成当前时间，而是留给
     * {@link #fillShootTimeFromExif} 先尝试从照片里读真实拍摄时间，
     * 读不到才由 Service 层用当前时间收底。</p>
     */
    private CreateRecordDTO parseMeta(String metaJson) {
        if (metaJson == null || metaJson.isBlank()) {
            // shootTime 留空，等EXIF 兜底或 Service 层收底
            return new CreateRecordDTO();
        }
        try {
            return objectMapper.readValue(metaJson, CreateRecordDTO.class);
        } catch (Exception e) {
            // 这里不能静默吞掉，否则前端会看到「保存成功」但记录是空的
            log.warn("meta JSON 解析失败，已降级为仅图片记录。原因: {}", e.getMessage());
            log.debug("原始 meta: {}", metaJson);
            throw new cn.skylog.common.exception.BusinessException("照片信息解析失败，请重试");
        }
    }

    /**
     * 当 meta 里没有拍摄时间时，从上传文件里读EXIF 兜底
     *
     * <p>前端已解析过一次，但照片经平台压缩（如微信/QQ 传输）或格式转存后
     * APP1 段可能丢失；此时由后端从原始文件再取一次。
     * 读取失败不报错，只是保持原有时间。</p>
     */
    private void fillShootTimeFromExif(CreateRecordDTO dto, MultipartFile file) {
        if (dto.getShootTime() != null || file == null || file.isEmpty()) {
            return;
        }
        try (InputStream in = file.getInputStream()) {
            ExifReader.readShootTime(in).ifPresent(time -> {
                dto.setShootTime(time);
                log.info("已从照片 EXIF 读取拍摄时间：{}", time);
            });
        } catch (Exception e) {
            log.debug("从照片 EXIF 读取拍摄时间失败: {}", e.toString());
        }
    }

    /**
     * 保存上传的图片，返回可访问的相对路径
     */
    private String saveFile(MultipartFile file) {
        try {
            String original = file.getOriginalFilename();
            String ext = original != null && original.contains(".")
                    ? original.substring(original.lastIndexOf('.') + 1).toLowerCase()
                    : "jpg";
            String filename = UUID.randomUUID().toString().replace("-", "") + "." + ext;

            Path dir = Paths.get(uploadDir).toAbsolutePath().normalize();
            Files.createDirectories(dir);
            Path dest = dir.resolve(filename);
            file.transferTo(dest.toFile());

            return "/uploads/" + filename;
        } catch (IOException e) {
            log.error("文件保存失败", e);
            throw new cn.skylog.common.exception.BusinessException("图片保存失败");
        }
    }
}
