package cn.skylog.controller;

import cn.skylog.common.result.Result;
import cn.skylog.common.util.JwtUtil;
import cn.skylog.entity.SkyRecord;
import cn.skylog.service.AnalysisService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@Tag(name = "04-数据分析")
@RestController
@RequestMapping("/api/analysis")
@RequiredArgsConstructor
public class AnalysisController {

    private final AnalysisService analysisService;
    private final JwtUtil jwtUtil;

    @Operation(summary = "概览统计")
    @GetMapping("/summary")
    public Result<Map<String, Object>> summary(@RequestHeader(value = "Authorization", required = false) String header) {
        return Result.success(analysisService.summary(jwtUtil.requireUserId(header)));
    }

    @Operation(summary = "云量趋势（day / week / month）")
    @GetMapping("/cloud-trend")
    public Result<List<Map<String, Object>>> cloudTrend(
            @RequestHeader(value = "Authorization", required = false) String header,
            @RequestParam(defaultValue = "month") String granularity) {
        return Result.success(analysisService.cloudTrend(jwtUtil.requireUserId(header), granularity));
    }

    @Operation(summary = "天气类型占比")
    @GetMapping("/weather-pie")
    public Result<List<Map<String, Object>>> weatherPie(@RequestHeader(value = "Authorization", required = false) String header) {
        return Result.success(analysisService.weatherPie(jwtUtil.requireUserId(header)));
    }

    @Operation(summary = "月度热力矩阵")
    @GetMapping("/monthly-heatmap")
    public Result<List<Map<String, Object>>> monthlyHeatmap(@RequestHeader(value = "Authorization", required = false) String header) {
        return Result.success(analysisService.monthlyHeatmap(jwtUtil.requireUserId(header)));
    }

    @Operation(summary = "最佳拍摄日 Top N")
    @GetMapping("/best-days")
    public Result<List<SkyRecord>> bestDays(@RequestHeader(value = "Authorization", required = false) String header,
                                             @RequestParam(defaultValue = "10") Integer limit) {
        return Result.success(analysisService.bestDays(jwtUtil.requireUserId(header), limit));
    }

    @Operation(summary = "年度天空报告")
    @GetMapping("/annual-report")
    public Result<Map<String, Object>> annualReport(@RequestHeader(value = "Authorization", required = false) String header,
                                                     @RequestParam(required = false) String year) {
        Long userId = jwtUtil.requireUserId(header);
        // 不传年份时，默认取该用户最近有记录的一年，避免新用户或跨年场景返回空报告
        if (year == null || year.isBlank()) {
            year = analysisService.latestYear(userId);
        }
        return Result.success(analysisService.annualReportCached(userId, year));
    }
}
