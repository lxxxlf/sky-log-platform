package cn.skylog.controller;

import cn.skylog.common.result.Result;
import cn.skylog.service.WeatherService;
import cn.skylog.util.SunsetScoreCalculator;
import cn.skylog.vo.WeatherVO;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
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

    /** 未传坐标时的默认位置（application.yml 的 sky.weather.default-*） */
    @Value("${sky.weather.default-lat:31.2304}")
    private double defaultLat;
    @Value("${sky.weather.default-lon:121.4737}")
    private double defaultLon;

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

    /**
     * 未来 N 天天气预报。
     *
     * <p>lat/lon 允许不传：仪表盘与 AI 助手页的概览卡片没有明确位置上下文，
     * 缺省时用配置的默认城市，避免调用方漏参数直接 500。</p>
     */
    @Operation(summary = "未来 N 天天气预报（不传坐标时用默认城市）")
    @GetMapping("/forecast")
    public Result<List<WeatherVO>> forecast(@RequestParam(required = false) Double lat,
                                            @RequestParam(required = false) Double lon,
                                            @RequestParam(defaultValue = "7") Integer days) {
        double la = lat == null ? defaultLat : lat;
        double lo = lon == null ? defaultLon : lon;
        return Result.success(weatherService.fetchForecast(la, lo, days));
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
