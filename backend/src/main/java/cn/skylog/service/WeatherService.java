package cn.skylog.service;

import cn.skylog.common.exception.BusinessException;
import cn.skylog.util.SunsetScoreCalculator;
import cn.skylog.vo.WeatherVO;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.client.ClientHttpResponse;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.io.InputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Open-Meteo 气象服务（免费、免 API Key）
 *
 * <p>归档接口用于历史查询（拍摄时刻），预报接口用于未来 7 天晚霞概率预测。</p>
 *
 * <p>Open-Meteo 的 hourly 与 daily 数组按索引对齐，daily 使用当天索引，
 * 因此这里把 sunrise/sunset 从 daily 数组中按日期匹配出来。</p>
 */
@Slf4j
@Service
public class WeatherService {

    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    @Value("${sky.weather.archive-url}")
    private String archiveUrl;

    @Value("${sky.weather.forecast-url}")
    private String forecastUrl;

    @Value("${sky.weather.geocode-url}")
    private String geocodeUrl;

    @Value("${sky.weather.cache-minutes}")
    private Long cacheMinutes;

    /** 简单缓存：key = 经纬度(2位小数)+时间(分钟)，value = 气象结果 */
    private final Map<String, CacheEntry<WeatherVO>> cache = new ConcurrentHashMap<>();

    /** 独立的普通类（泛型化后同时服务于归档与预报缓存），避免静态嵌套类无法访问实例字段 cacheMinutes */
    private class CacheEntry<T> {
        private final T data;
        private final long timestamp;

        CacheEntry(T data) {
            this(data, System.currentTimeMillis());
        }

        CacheEntry(T data, long timestamp) {
            this.data = data;
            this.timestamp = timestamp;
        }

        T data() {
            return data;
        }

        boolean expired(long minutes) {
            return System.currentTimeMillis() - timestamp > minutes * 60_000;
        }
    }

    private static final DateTimeFormatter ISO_MINUTE = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm");

    public WeatherService(RestClient.Builder builder, ObjectMapper objectMapper) {
        this.restClient = builder.build();
        this.objectMapper = objectMapper;
    }

    /**
     * 查询拍摄时刻的历史气象数据（用于自动绑定）
     *
     * @param latitude  纬度
     * @param longitude 经度
     * @param time      拍摄时间
     * @return 气象快照；调用失败时抛出业务异常，由上层降级处理
     */
    public WeatherVO fetchArchiveWeather(Double latitude, Double longitude, LocalDateTime time) {
        String cacheKey = String.format("%.2f,%.2f,%s", latitude, longitude,
                time.format(DateTimeFormatter.ofPattern("yyyyMMddHHmm")));
        CacheEntry<WeatherVO> cached = cache.get(cacheKey);
        if (cached != null && !cached.expired(cacheMinutes)) {
            log.debug("命中气象缓存: {}", cacheKey);
            return cached.data();
        }

        String startDate = time.toLocalDate().minusDays(1).toString();
        String endDate = time.toLocalDate().plusDays(1).toString();

        String url = archiveUrl
                + "?latitude=" + latitude
                + "&longitude=" + longitude
                + "&start_date=" + startDate
                + "&end_date=" + endDate
                + "&hourly=temperature_2m,relative_humidity_2m,cloud_cover,cloud_cover_low,"
                + "cloud_cover_mid,cloud_cover_high,wind_speed_10m,wind_direction_10m,visibility,precipitation"
                + "&daily=sunrise,sunset,precipitation_sum"
                + "&timezone=Asia/Shanghai";

        try {
            log.debug("调用 Open-Meteo归档接口: {}", url);
            String json = restClient.get().uri(url).retrieve()
                    .onStatus(HttpStatusCode::isError, (req, res) -> {
                        log.warn("Open-Meteo 返回 {}，请求: {}，响应: {}",
                                res.getStatusCode(), url, readBodyQuietly(res));
                        throw new BusinessException("气象服务返回异常: " + res.getStatusCode());
                    })
                    .body(String.class);
            WeatherVO vo = parseArchive(json, time);
            cache.put(cacheKey, new CacheEntry<>(vo));
            return vo;
        } catch (Exception e) {
            log.warn("Open-Meteo 归档接口调用失败: {}", e.getMessage());
            throw new BusinessException("气象数据获取失败，请稍后重试或手动补录");
        }
    }

    /** 读取错误响应体，失败不影响主流程 */
    private String readBodyQuietly(ClientHttpResponse res) {
        try (InputStream is = res.getBody()) {
            return new String(is.readAllBytes(), StandardCharsets.UTF_8);
        } catch (Exception ignore) {
            return "(无法读取)";
        }
    }

    /**
     * 解析归档接口响应，定位到最接近拍摄时刻的小时
     */
    private WeatherVO parseArchive(String json, LocalDateTime target) throws Exception {
        JsonNode root = objectMapper.readTree(json);
        JsonNode hourly = root.path("hourly");

        JsonNode times = hourly.path("time");
        int bestIndex = -1;
        long bestDiff = Long.MAX_VALUE;
        for (int i = 0; i < times.size(); i++) {
            // Open-Meteo 返回的时间格式为 yyyy-MM-ddTHH:mm
            LocalDateTime t = LocalDateTime.parse(times.get(i).asText() + ":00");
            long diff = Math.abs(t.toEpochSecond(java.time.ZoneOffset.ofHours(8))
                    - target.toEpochSecond(java.time.ZoneOffset.ofHours(8)));
            if (diff < bestDiff) {
                bestDiff = diff;
                bestIndex = i;
            }
        }
        if (bestIndex < 0) {
            throw new BusinessException("气象数据解析失败");
        }

        WeatherVO vo = new WeatherVO();
        vo.setTime(LocalDateTime.parse(times.get(bestIndex).asText() + ":00"));
        vo.setTemperature(pick(hourly, "temperature_2m", bestIndex));
        vo.setHumidity(pick(hourly, "relative_humidity_2m", bestIndex));
        vo.setCloudCover(pick(hourly, "cloud_cover", bestIndex));
        vo.setCloudLow(pick(hourly, "cloud_cover_low", bestIndex));
        vo.setCloudMid(pick(hourly, "cloud_cover_mid", bestIndex));
        vo.setCloudHigh(pick(hourly, "cloud_cover_high", bestIndex));
        vo.setWindSpeed(pick(hourly, "wind_speed_10m", bestIndex));
        vo.setWindDirection(pick(hourly, "wind_direction_10m", bestIndex));
        vo.setVisibility(pick(hourly, "visibility", bestIndex));
        // Open-Meteo 的归档接口不提供历史能见度（整段为 null），
        // 这里仅做防御性兜底；取不到就保持 null，交给规则引擎按默认满分处理，
        // 绝不能填 0，否则会被当成「能见度极差」而误扣分
        if (vo.getVisibility() == null) {
            vo.setVisibility(pick(hourly, "visibility", firstValidIndex(hourly, "visibility")));
        }
        vo.setPrecipitation(pick(hourly, "precipitation", bestIndex));

        // sunrise / sunset 从 daily 数组按日期匹配
        JsonNode daily = root.path("daily");
        JsonNode dTimes = daily.path("time");
        LocalDate targetDate = target.toLocalDate();
        for (int i = 0; i < dTimes.size(); i++) {
            if (dTimes.get(i).asText().equals(targetDate.toString())) {
                vo.setSunrise(parseDayTime(daily, "sunrise", i));
                vo.setSunset(parseDayTime(daily, "sunset", i));
                break;
            }
        }

        fillDerived(vo);
        return vo;
    }

    /**
     * 未来 7 天预报（用于晚霞概率预测）
     */
    public List<WeatherVO> fetchForecast(Double latitude, Double longitude, int days) {
        String cacheKey = String.format("forecast,%.2f,%.2f,%d", latitude, longitude, days);
        CacheEntry<List<WeatherVO>> cached = forecastCache.get(cacheKey);
        if (cached != null && !cached.expired(cacheMinutes)) {
            log.debug("命中预报缓存: {}", cacheKey);
            return cached.data();
        }

        String url = forecastUrl
                + "?latitude=" + latitude
                + "&longitude=" + longitude
                + "&daily=cloud_cover_mean,precipitation_sum,wind_speed_10m_max,wind_direction_10m_dominant,"
                + "temperature_2m_max,temperature_2m_min,relative_humidity_2m_mean,sunrise,sunset,visibility_mean"
                + "&forecast_days=" + days
                + "&timezone=Asia/Shanghai";

        try {
            String json = restClient.get().uri(url).retrieve()
                    .onStatus(HttpStatusCode::isError, (req, res) -> {
                        log.warn("Open-Meteo 预报接口返回 {}，响应: {}",
                                res.getStatusCode(), readBodyQuietly(res));
                        throw new BusinessException("预报服务异常: " + res.getStatusCode());
                    })
                    .body(String.class);
            JsonNode daily = objectMapper.readTree(json).path("daily");
            List<WeatherVO> list = new ArrayList<>();

            int n = daily.path("time").size();
            for (int i = 0; i < n; i++) {
                WeatherVO vo = new WeatherVO();
                vo.setTime(LocalDate.parse(daily.path("time").get(i).asText()).atStartOfDay());
                double total = d(daily, "cloud_cover_mean", i);
                // 预报接口只给总云量，按典型晚霞结构做合理分项假设
                vo.setCloudCover(total);
                vo.setCloudLow(round(total * 0.25));
                vo.setCloudMid(round(total * 0.35));
                vo.setCloudHigh(round(total * 0.40));
                vo.setPrecipitation(d(daily, "precipitation_sum", i));
                vo.setWindSpeed(d(daily, "wind_speed_10m_max", i));
                vo.setVisibility(d(daily, "visibility_mean", i));
                // 日出日落温差取均值作为代表温度；风向取当日主导风向
                double tMax = d(daily, "temperature_2m_max", i);
                double tMin = d(daily, "temperature_2m_min", i);
                vo.setTemperature((tMax + tMin) / 2);
                vo.setHumidity(d(daily, "relative_humidity_2m_mean", i));
                vo.setWindDirection(d(daily, "wind_direction_10m_dominant", i));
                vo.setSunrise(parseDayTime(daily, "sunrise", i));
                vo.setSunset(parseDayTime(daily, "sunset", i));
                fillDerived(vo);
                list.add(vo);
            }
            forecastCache.put(cacheKey,
                    new CacheEntry<>(list, System.currentTimeMillis()));
            return list;
        } catch (Exception e) {
            log.warn("Open-Meteo 预报接口调用失败: {}", e.getMessage());
            throw new BusinessException("天气预报获取失败，请稍后重试");
        }
    }

    private final Map<String, CacheEntry<List<WeatherVO>>> forecastCache = new ConcurrentHashMap<>();

    /**
     * 城市名 → 经纬度
     */
    public List<Map<String, Object>> geocode(String cityName) {
        String url = geocodeUrl + "?name=" + cityName + "&count=5&language=zh&format=json";
        try {
            String json = restClient.get().uri(url).retrieve().body(String.class);
            JsonNode results = objectMapper.readTree(json).path("results");
            List<Map<String, Object>> list = new ArrayList<>();
            for (JsonNode r : results) {
                Map<String, Object> m = new java.util.HashMap<>();
                m.put("name", r.path("name").asText());
                m.put("country", r.path("country").asText());
                m.put("admin1", r.path("admin1").asText());
                m.put("latitude", r.path("latitude").asDouble());
                m.put("longitude", r.path("longitude").asDouble());
                list.add(m);
            }
            return list;
        } catch (Exception e) {
            log.warn("地理编码失败: {}", e.getMessage());
            throw new BusinessException("城市定位失败，请手动选择经纬度");
        }
    }

    /** 计算派生字段：天气描述与晚霞指数 */
    private void fillDerived(WeatherVO vo) {
        vo.setWeatherDesc(SunsetScoreCalculator.weatherDesc(vo.getCloudCover(), vo.getPrecipitation()));
        SunsetScoreCalculator.ScoreResult score = SunsetScoreCalculator.calculate(
                vo.getCloudLow(), vo.getCloudMid(), vo.getCloudHigh(),
                vo.getPrecipitation(), vo.getWindSpeed(), vo.getVisibility());
        vo.setSunsetScore(score.getScore());
        vo.setSunsetLevel(score.getLevel());
        vo.setAdvice(score.getAdvice());
    }

    /** 在小时数组中找到第一个非 null 值的下标，全为 null 时返回 -1 */
    private int firstValidIndex(JsonNode hourly, String field) {
        JsonNode arr = hourly.path(field);
        for (int i = 0; i < arr.size(); i++) {
            if (!arr.get(i).isNull()) {
                return i;
            }
        }
        return -1;
    }

    private Double pick(JsonNode hourly, String field, int index) {
        JsonNode arr = hourly.path(field);
        if (index < 0 || index >= arr.size()) return null;
        JsonNode v = arr.get(index);
        return v.isNull() ? null : v.asDouble();
    }

    private double d(JsonNode node, String field, int index) {
        JsonNode v = node.path(field).get(index);
        return v == null || v.isNull() ? 0 : v.asDouble();
    }

    private double round(double v) {
        return BigDecimal.valueOf(v).setScale(1, RoundingMode.HALF_UP).doubleValue();
    }

    private LocalDateTime parseDayTime(JsonNode daily, String field, int index) {
        JsonNode arr = daily.path(field);
        if (index >= arr.size()) return null;
        JsonNode v = arr.get(index);
        if (v.isNull()) return null;
        String s = v.asText();
        try {
            return LocalDateTime.parse(s.length() == 16 ? s + ":00" : s);
        } catch (Exception e) {
            try {
                return LocalDate.parse(s).atStartOfDay();
            } catch (Exception ex) {
                return null;
            }
        }
    }
}
