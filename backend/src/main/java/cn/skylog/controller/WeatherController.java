package cn.skylog.controller;

import cn.skylog.common.result.Result;
import cn.skylog.service.WeatherService;
import cn.skylog.util.SunsetScoreCalculator;
import cn.skylog.vo.WeatherVO;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Tag(name = "03-气象服务")
@RestController
@RequestMapping("/api/weather")
@RequiredArgsConstructor
public class WeatherController {

    private final WeatherService weatherService;

    @Operation(summary = "城市名 → 经纬度（Open-Meteo 地理编码，无需 Key）")
    @GetMapping("/geocode")
    public Result<List<Map<String, Object>>> geocode(@RequestParam String city) {
        return Result.success(weatherService.geocode(city));
    }

    @Operation(summary = "查询指定时刻的历史气象（照片自动绑定用）")
    @GetMapping("/archive")
    public Result<WeatherVO> archive(@RequestParam Double lat,
                                     @RequestParam Double lon,
                                     @RequestParam(required = false) String date) {
        LocalDateTime time = date == null ? LocalDateTime.now()
                : LocalDateTime.parse(date.length() <= 16 ? date + ":00" : date);
        return Result.success(weatherService.fetchArchiveWeather(lat, lon, time));
    }

    @Operation(summary = "未来 N 天天气预报")
    @GetMapping("/forecast")
    public Result<List<WeatherVO>> forecast(@RequestParam Double lat,
                                             @RequestParam Double lon,
                                             @RequestParam(defaultValue = "7") Integer days) {
        return Result.success(weatherService.fetchForecast(lat, lon, days));
    }

    @Operation(summary = "晚霞出片指数计算（规则引擎，无需联网）")
    @GetMapping("/sunset-score")
    public Result<SunsetScoreCalculator.ScoreResult> sunsetScore(
            @RequestParam(defaultValue = "0") Double cloudLow,
            @RequestParam(defaultValue = "0") Double cloudMid,
            @RequestParam(defaultValue = "0") Double cloudHigh,
            @RequestParam(defaultValue = "0") Double precipitation,
            @RequestParam(defaultValue = "0") Double windSpeed,
            @RequestParam(defaultValue = "20000") Double visibility) {
        return Result.success(SunsetScoreCalculator.calculate(
                cloudLow, cloudMid, cloudHigh, precipitation, windSpeed, visibility));
    }
}
