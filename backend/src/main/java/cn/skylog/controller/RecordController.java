package cn.skylog.controller;

import cn.skylog.common.result.Result;
import cn.skylog.common.util.JwtUtil;
import cn.skylog.dto.CreateRecordDTO;
import cn.skylog.dto.RecordQuery;
import cn.skylog.entity.SkyRecord;
import cn.skylog.service.RecordService;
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
     */
    private CreateRecordDTO parseMeta(String metaJson) {
        if (metaJson == null || metaJson.isBlank()) {
            CreateRecordDTO dto = new CreateRecordDTO();
            dto.setShootTime(LocalDateTime.now());
            return dto;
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
