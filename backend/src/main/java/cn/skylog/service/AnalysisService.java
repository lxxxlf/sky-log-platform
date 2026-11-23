package cn.skylog.service;

import cn.skylog.common.util.RowUtil;
import cn.skylog.mapper.SkyRecordMapper;
import cn.skylog.entity.SkyRecord;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

/**
 * 数据分析服务
 *
 * <p>所有聚合都下推到 SQL 完成（见 SkyRecordMapper.xml），
 * 这里只做数据整形，避免在 Java 里做大数据量的统计。</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AnalysisService {

    private final SkyRecordMapper recordMapper;

    /** 年度报告缓存：key=userId|year，value=带时间戳的快照（T08：10 分钟 TTL） */
    private final java.util.concurrent.ConcurrentHashMap<String, CacheEntry> annualCache = new java.util.concurrent.ConcurrentHashMap<>();
    private static final long CACHE_TTL_MS = 10 * 60 * 1000;

    private static class CacheEntry {
        final long time;
        final Map<String, Object> data;
        CacheEntry(long time, Map<String, Object> data) { this.time = time; this.data = data; }
    }

    /** 带 10 分钟缓存的年度报告入口 */
    public Map<String, Object> annualReportCached(Long userId, String year) {
        String key = userId + "|" + year;
        long now = System.currentTimeMillis();
        CacheEntry hit = annualCache.get(key);
        if (hit != null && now - hit.time < CACHE_TTL_MS) {
            log.debug("年度报告命中缓存: {}", key);
            return hit.data;
        }
        Map<String, Object> fresh = annualReport(userId, year);
        annualCache.put(key, new CacheEntry(now, fresh));
        // 简易容量控制：超过 200 条时清理过期项，防止无界增长
        if (annualCache.size() > 200) {
            annualCache.entrySet().removeIf(e -> now - e.getValue().time >= CACHE_TTL_MS);
        }
        return fresh;
    }

    /** 概览统计 */
    public Map<String, Object> summary(Long userId) {
        Map<String, Object> result = new LinkedHashMap<>();
        Map<String, Object> raw = recordMapper.selectSummary(userId);
        if (raw == null) {
            return result;
        }

        // H2 / 部分数据库返回的 Map key 全大写，这里统一做一次兼容取值
        result.put("totalRecords", num(RowUtil.pick(raw, "totalRecords")));
        result.put("cityCount", num(RowUtil.pick(raw, "cityCount")));
        result.put("observeDays", num(RowUtil.pick(raw, "observeDays")));
        result.put("avgCloud", num(RowUtil.pick(raw, "avgCloud")));
        result.put("avgScore", num(RowUtil.pick(raw, "avgScore")));
        result.put("topScore", num(RowUtil.pick(raw, "topScore")));

        // 最常拍的天气
        List<Map<String, Object>> pie = recordMapper.selectWeatherPie(userId);
        if (!pie.isEmpty()) {
            Map<String, Object> fav = pie.stream()
                    .max(Comparator.comparingInt(m -> num(RowUtil.pick(m, "num")).intValue()))
                    .orElse(null);
            result.put("favoriteWeather", fav == null ? null : RowUtil.pick(fav, "name"));
        }

        // 记录最多的城市：交给数据库 GROUP BY，避免 selectList 只查单列时
        // cityName 为 null 的行构造出null 对象引发空指针
        Map<String, Object> topCity = recordMapper.selectTopCity(userId);
        if (topCity != null && RowUtil.has(topCity, "topCity")) {
            result.put("topCity", RowUtil.pick(topCity, "topCity"));
        }
        return result;
    }

    /** 云量趋势 */
    public List<Map<String, Object>> cloudTrend(Long userId, String granularity) {
        List<Map<String, Object>> raw = recordMapper.selectCloudTrend(userId,
                granularity == null ? "month" : granularity);
        List<Map<String, Object>> list = new ArrayList<>();
        for (Map<String, Object> row : raw) {
            Map<String, Object> m = new LinkedHashMap<>();
            Object bucket = RowUtil.has(row, "bucket") ? RowUtil.pick(row, "bucket") : RowUtil.pick(row, "statMonth");
            m.put("date", String.valueOf(bucket));
            m.put("cloudCover", num(RowUtil.pick(row, "cloudCover")));
            m.put("temperature", num(RowUtil.pick(row, "temperature")));
            m.put("humidity", num(RowUtil.pick(row, "humidity")));
            m.put("count", num(RowUtil.pick(row, "num")));
            list.add(m);
        }
        return list;
    }

    /** 天气占比 */
    public List<Map<String, Object>> weatherPie(Long userId) {
        // 整形为标准 key，避免 H2 返回大写别名导致前端读不到 name/num
        return recordMapper.selectWeatherPie(userId).stream().map(r -> {
            Map<String, Object> item = new java.util.LinkedHashMap<>();
            item.put("name", RowUtil.pick(r, "name"));
            item.put("num", RowUtil.intOf(r, "num"));
            return item;
        }).toList();
    }

    /**
     * 月度热力矩阵：重组成 [{year, months:[{month, count, avgCloud, avgScore}]}]
     */
    public List<Map<String, Object>> monthlyHeatmap(Long userId) {
        List<Map<String, Object>> raw = recordMapper.selectMonthlyData(userId);
        Map<String, Map<Integer, Map<String, Object>>> grouped = new TreeMap<>();

        for (Map<String, Object> row : raw) {
            String year = String.valueOf(RowUtil.pick(row, "statYear"));
            int month = num(RowUtil.pick(row, "statMonth")).intValue();
            grouped.computeIfAbsent(year, k -> new TreeMap<>()).put(month, row);
        }

        List<Map<String, Object>> result = new ArrayList<>();
        grouped.forEach((year, months) -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("year", year);
            List<Map<String, Object>> monthList = new ArrayList<>();
            for (int m = 1; m <= 12; m++) {
                Map<String, Object> cell = new LinkedHashMap<>();
                cell.put("month", m);
                Map<String, Object> data = months.get(m);
                cell.put("count", data == null ? 0 : num(RowUtil.pick(data, "num")));
                cell.put("avgCloud", data == null ? 0 : num(RowUtil.pick(data, "avgCloud")));
                cell.put("avgScore", data == null ? 0 : num(RowUtil.pick(data, "avgScore")));
                monthList.add(cell);
            }
            item.put("months", monthList);
            result.add(item);
        });
        return result;
    }

    /** 最佳拍摄日 Top N */
    public List<SkyRecord> bestDays(Long userId, int limit) {
        return recordMapper.selectList(Wrappers.<SkyRecord>lambdaQuery()
                .eq(SkyRecord::getUserId, userId)
                .orderByDesc(SkyRecord::getSunsetScore)
                .last("LIMIT " + Math.min(limit, 100)));
    }

    /** 该用户最近有记录的自然年，无记录时返回当前年 */
    public String latestYear(Long userId) {
        List<SkyRecord> latest = recordMapper.selectList(Wrappers.<SkyRecord>lambdaQuery()
                .eq(SkyRecord::getUserId, userId)
                .orderByDesc(SkyRecord::getShootTime)
                .last("LIMIT 1"));
        if (latest.isEmpty() || latest.get(0).getShootTime() == null) {
            return String.valueOf(java.time.LocalDate.now().getYear());
        }
        return String.valueOf(latest.get(0).getShootTime().getYear());
    }

    /** 年度天空报告 */
    public Map<String, Object> annualReport(Long userId, String year) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("year", year);

        Map<String, Object> raw = recordMapper.selectAnnualReport(userId, year);
        if (raw == null || num(RowUtil.pick(raw, "totalRecords")).intValue() == 0) {
            // 空年份返回全 0 完整字段，前端不出现 undefined / 报错（T08）
            result.put("totalRecords", 0);
            result.put("observeDays", 0);
            result.put("cities", 0);
            result.put("avgCloud", 0);
            result.put("topScore", 0);
            result.put("longestStreak", 0);
            result.put("topTags", List.of());
            result.put("firstRecord", null);
            result.put("bestRecord", null);
            result.put("peakMonth", null);
            result.put("favoriteWeather", null);
            return result;
        }

        result.put("totalRecords", num(RowUtil.pick(raw, "totalRecords")));
        result.put("cities", num(RowUtil.pick(raw, "cities")));
        result.put("observeDays", num(RowUtil.pick(raw, "observeDays")));
        result.put("avgCloud", num(RowUtil.pick(raw, "avgCloud")));
        result.put("topScore", num(RowUtil.pick(raw, "topScore")));

        // 第一条与最高分记录
        SkyRecord first = recordMapper.selectOne(Wrappers.<SkyRecord>lambdaQuery()
                .eq(SkyRecord::getUserId, userId)
                .likeRight(SkyRecord::getShootTime, year)
                .orderByAsc(SkyRecord::getShootTime)
                .last("LIMIT 1"));
        if (first != null) {
            Map<String, Object> f = new LinkedHashMap<>();
            f.put("date", first.getShootTime().format(DateTimeFormatter.ofPattern("yyyy-MM-dd")));
            f.put("city", first.getCityName());
            f.put("title", first.getTitle());
            result.put("firstRecord", f);
        }

        SkyRecord best = recordMapper.selectOne(Wrappers.<SkyRecord>lambdaQuery()
                .eq(SkyRecord::getUserId, userId)
                .likeRight(SkyRecord::getShootTime, year)
                .orderByDesc(SkyRecord::getSunsetScore)
                .last("LIMIT 1"));
        if (best != null) {
            Map<String, Object> b = new LinkedHashMap<>();
            b.put("date", best.getShootTime().format(DateTimeFormatter.ofPattern("yyyy-MM-dd")));
            b.put("city", best.getCityName());
            b.put("title", best.getTitle());
            b.put("score", num(best.getSunsetScore()));
            result.put("bestRecord", b);
        }

        // 最活跃月份
        List<Map<String, Object>> monthly = recordMapper.selectMonthlyData(userId);
        monthly.stream()
                .filter(m -> year.equals(String.valueOf(RowUtil.pick(m, "statYear"))))
                .max(Comparator.comparingInt(m -> num(RowUtil.pick(m, "num")).intValue()))
                .ifPresent(m -> {
                    Map<String, Object> p = new LinkedHashMap<>();
                    p.put("month", num(RowUtil.pick(m, "statMonth")).intValue());
                    p.put("count", num(RowUtil.pick(m, "num")));
                    result.put("peakMonth", p);
                });

        // 最常拍天气
        List<Map<String, Object>> pie = recordMapper.selectWeatherPie(userId);
        if (!pie.isEmpty()) {
            Map<String, Object> fav = pie.stream()
                    .max(Comparator.comparingInt(m -> num(RowUtil.pick(m, "num")).intValue()))
                    .orElse(null);
            if (fav != null) {
                Map<String, Object> f = new LinkedHashMap<>();
                f.put("name", fav.get("name"));
                f.put("count", num(fav.get("value")));
                result.put("favoriteWeather", f);
            }
        }

        result.put("longestStreak", calcLongestStreak(userId, year));
        result.put("topTags", List.of());
        return result;
    }

    /** 计算最长连续记录天数 */
    private int calcLongestStreak(Long userId, String year) {
        List<SkyRecord> records = recordMapper.selectList(Wrappers.<SkyRecord>lambdaQuery()
                .eq(SkyRecord::getUserId, userId)
                .likeRight(SkyRecord::getShootTime, year)
                .select(SkyRecord::getShootTime));
        Set<String> days = records.stream()
                .map(r -> r.getShootTime().format(DateTimeFormatter.ofPattern("yyyy-MM-dd")))
                .collect(Collectors.toCollection(TreeSet::new));
        int longest = 0;
        int cur = 0;
        String prev = null;
        for (String d : days) {
            if (prev != null) {
                LocalDateHolder a = new LocalDateHolder(prev);
                LocalDateHolder b = new LocalDateHolder(d);
                if (a.diffDays(b) == 1) cur++;
                else cur = 1;
            } else {
                cur = 1;
            }
            longest = Math.max(longest, cur);
            prev = d;
        }
        return longest;
    }

    /** 简单的日期差计算 */
    static class LocalDateHolder {
        private final java.time.LocalDate date;
        LocalDateHolder(String s) { this.date = java.time.LocalDate.parse(s); }
        int diffDays(LocalDateHolder o) {
            return (int) Math.abs(java.time.temporal.ChronoUnit.DAYS.between(date, o.date));
        }
    }

    private Integer num(Object o) {
        if (o == null) return 0;
        if (o instanceof Number n) return n.intValue();
        try {
            return Integer.valueOf(o.toString().split("\\.")[0]);
        } catch (Exception e) {
            return 0;
        }
    }
}
