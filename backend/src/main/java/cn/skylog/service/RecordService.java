package cn.skylog.service;

import cn.skylog.common.exception.BusinessException;
import cn.skylog.common.util.RowUtil;
import cn.skylog.dto.CreateRecordDTO;
import cn.skylog.dto.RecordQuery;
import cn.skylog.entity.SkyRecord;
import cn.skylog.entity.SkyTag;
import cn.skylog.mapper.SkyRecordMapper;
import cn.skylog.mapper.SkyTagMapper;
import cn.skylog.util.SunsetScoreCalculator;
import cn.skylog.vo.PageResult;
import cn.skylog.vo.CursorPageVO;
import cn.skylog.vo.WeatherVO;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * 天空记录服务
 *
 * <p>核心逻辑在 {@link #createRecord}：上传照片后若未提供气象数据，
 * 会按「拍摄时间 + 经纬度」自动调用 Open-Meteo 补全并绑定。</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class RecordService {

    private final SkyRecordMapper recordMapper;
    private final SkyTagMapper tagMapper;
    private final WeatherService weatherService;

    // ---------------- 查询 ----------------

    public PageResult<SkyRecord> page(RecordQuery q, Long userId) {
        Page<SkyRecord> page = new Page<>(q.getPage(), q.getSize());
        // 结束日期补到当天23:59:59，否则「某月」查询会漏掉当天数据。
        // 注意必须先判空再拼接，否则 null + 字符串会得到字面量 "null 23:59:59"
        String startDate = isBlank(q.getStartDate()) ? null : q.getStartDate();
        String endDate = isBlank(q.getEndDate()) ? null : q.getEndDate() + " 23:59:59";

        IPage<SkyRecord> result = recordMapper.selectPageWithFilter(page, userId,
                q.getCityName(), q.getWeatherDesc(), q.getMinScore(), q.getMaxScore(),
                q.getKeyword(), startDate, endDate);
        fillTags(result.getRecords());
        return PageResult.of(result);
    }

    // ---------------- T06 游标分页 ----------------

    /**
     * 游标分页：返回 size 条 + 判断 hasMore（多查一条）。
     * cursor 为 base64("epochMilli|id")，null/非法视为首页。
     */
    public CursorPageVO<SkyRecord> cursorPage(RecordQuery q, Long userId, String cursor) {
        LocalDateTime cursorTime = null;
        Long cursorId = null;
        if (!isBlank(cursor)) {
            try {
                String raw = new String(java.util.Base64.getUrlDecoder().decode(cursor),
                        java.nio.charset.StandardCharsets.UTF_8);
                String[] parts = raw.split("\\|");
                if (parts.length == 2) {
                    // 用 ISO 本地时间字符串保留微秒精度（epochMilli 会截断纳秒，导致同毫秒记录丢失）
                    cursorTime = java.time.LocalDateTime.parse(parts[0]);
                    cursorId = Long.parseLong(parts[1]);
                }
            } catch (Exception e) {
                log.warn("非法游标，按首页处理: {}", cursor);
            }
        }
        int size = q.getSize() == null ? 12 : Math.min(q.getSize(), 100);
        String startDate = isBlank(q.getStartDate()) ? null : q.getStartDate();
        String endDate = isBlank(q.getEndDate()) ? null : q.getEndDate() + " 23:59:59";

        // 多取一条判断 hasMore
        List<SkyRecord> all = recordMapper.selectByCursor(userId,
                q.getCityName(), q.getWeatherDesc(), q.getMinScore(), q.getMaxScore(),
                q.getKeyword(), startDate, endDate, cursorTime, cursorId, size + 1);
        boolean hasMore = all.size() > size;
        List<SkyRecord> page = hasMore ? all.subList(0, size) : all;
        fillTags(page);

        CursorPageVO<SkyRecord> vo = new CursorPageVO<>();
        vo.setList(page);
        vo.setHasMore(hasMore);
        // 仅首页统计总数，避免每次翻页都 COUNT
        if (cursorTime == null && cursorId == null) {
            Long total = recordMapper.countByFilter(userId,
                    q.getCityName(), q.getWeatherDesc(), q.getMinScore(), q.getMaxScore(),
                    q.getKeyword(), startDate, endDate);
            vo.setTotal(total == null ? 0 : total);
        }
        if (hasMore && !page.isEmpty()) {
            SkyRecord last = page.get(page.size() - 1);
            if (last.getCreatedAt() != null) {
                // 保留微秒精度的 ISO 字符串，避免 epochMilli 截断造成同毫秒记录被跳过
                String raw = last.getCreatedAt().format(java.time.format.DateTimeFormatter.ISO_LOCAL_DATE_TIME)
                        + "|" + last.getId();
                vo.setNextCursor(java.util.Base64.getUrlEncoder().withoutPadding()
                        .encodeToString(raw.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
            }
        }
        return vo;
    }

    private boolean isBlank(String s) {
        return s == null || s.trim().isEmpty() || "null".equalsIgnoreCase(s.trim());
    }

    public SkyRecord detail(Long id, Long userId) {
        SkyRecord record = recordMapper.selectById(id);
        if (record == null) {
            throw new BusinessException("记录不存在");
        }
        if (!record.getUserId().equals(userId) && !"PUBLIC".equals(record.getVisibilityScope())) {
            throw new BusinessException("无权查看该记录");
        }
        record.setViewCount(record.getViewCount() + 1);
        recordMapper.updateById(record);
        fillTags(List.of(record));
        return record;
    }

    // ---------------- 新增（含气象自动绑定） ----------------

    @Transactional
    public SkyRecord createRecord(CreateRecordDTO dto, Long userId, String imageUrl) {
        SkyRecord record = new SkyRecord();
        record.setUserId(userId);
        record.setTitle(dto.getTitle());
        record.setDescription(dto.getDescription());
        record.setImageUrl(imageUrl);
        // shoot_time 是 NOT NULL 列，而 DTO 允许不填
        //（前端 EXIF 解析失败、后端兜底也没读到时会是 null），这里用当前时间收底
        record.setShootTime(dto.getShootTime() == null ? LocalDateTime.now() : dto.getShootTime());
        record.setPointId(dto.getPointId());
        record.setCityName(dto.getCityName());
        record.setLatitude(dto.getLatitude());
        record.setLongitude(dto.getLongitude());
        record.setCoordSystem(dto.getCoordSystem() == null ? "GCJ02" : dto.getCoordSystem());
        record.setVisibilityScope(dto.getVisibilityScope() == null ? "PUBLIC" : dto.getVisibilityScope());
        record.setFeatured(0);
        record.setLikeCount(0);
        record.setViewCount(0);

        // ---- 气象数据绑定 ----
        boolean hasWeather = dto.getCloudCover() != null;
        if (!hasWeather && dto.getLatitude() != null && dto.getLongitude() != null) {
            // 前端未提供气象数据 → 自动调用 Open-Meteo 拉取
            try {
                WeatherVO w = weatherService.fetchArchiveWeather(
                        dto.getLatitude().doubleValue(), dto.getLongitude().doubleValue(), dto.getShootTime());
                applyWeather(record, w);
                record.setFetchStatus("SUCCESS");
                record.setWeatherJson(null);
            } catch (Exception e) {
                log.warn("气象自动绑定失败，记录仍会保存: {}", e.getMessage());
                record.setFetchStatus("FAIL");
            }
        } else if (hasWeather) {
            // 前端已提供（Demo 模式或未来前端直连）
            record.setTemperature(dto.getTemperature());
            record.setHumidity(dto.getHumidity());
            record.setCloudCover(dto.getCloudCover());
            record.setCloudLow(dto.getCloudLow());
            record.setCloudMid(dto.getCloudMid());
            record.setCloudHigh(dto.getCloudHigh());
            record.setWindSpeed(dto.getWindSpeed());
            record.setVisibility(dto.getVisibility());
            record.setPrecipitation(dto.getPrecipitation());
            computeDerived(record);
            record.setFetchStatus("SUCCESS");
        } else {
            record.setFetchStatus("SKIP");
        }

        recordMapper.insert(record);

        if (dto.getTags() != null && !dto.getTags().isEmpty()) {
            saveTags(record.getId(), dto.getTags());
            record.setTags(dto.getTags());
        }
        return record;
    }

    /** 失败记录重试气象绑定 */
    public SkyRecord refetchWeather(Long id, Long userId) {
        SkyRecord record = recordMapper.selectById(id);
        if (record == null || !record.getUserId().equals(userId)) {
            throw new BusinessException("记录不存在");
        }
        if (record.getLatitude() == null || record.getLongitude() == null) {
            throw new BusinessException("该记录缺少经纬度，无法绑定气象数据");
        }
        try {
            WeatherVO w = weatherService.fetchArchiveWeather(
                    record.getLatitude().doubleValue(), record.getLongitude().doubleValue(), record.getShootTime());
            applyWeather(record, w);
            record.setFetchStatus("SUCCESS");
            recordMapper.updateById(record);
        } catch (Exception e) {
            throw new BusinessException("气象数据获取失败: " + e.getMessage());
        }
        return record;
    }

    @Transactional
    public void update(Long id, Long userId, CreateRecordDTO dto) {
        SkyRecord exist = recordMapper.selectById(id);
        if (exist == null || !exist.getUserId().equals(userId)) {
            throw new BusinessException("记录不存在或无权修改");
        }
        SkyRecord upd = new SkyRecord();
        upd.setId(id);
        upd.setTitle(dto.getTitle());
        upd.setDescription(dto.getDescription());
        upd.setShootTime(dto.getShootTime());
        upd.setCityName(dto.getCityName());
        upd.setVisibilityScope(dto.getVisibilityScope());
        recordMapper.updateById(upd);
    }

    public void delete(Long id, Long userId) {
        SkyRecord exist = recordMapper.selectById(id);
        if (exist == null || !exist.getUserId().equals(userId)) {
            throw new BusinessException("记录不存在或无权删除");
        }
        recordMapper.deleteById(id);
    }

    // ---------------- 点赞 / 收藏 ----------------

    public Map<String, Object> toggleLike(Long id) {
        SkyRecord record = recordMapper.selectById(id);
        if (record == null) throw new BusinessException("记录不存在");
        int count = record.getLikeCount() == null ? 0 : record.getLikeCount();
        SkyRecord upd = new SkyRecord();
        upd.setId(id);
        upd.setLikeCount(count + 1);
        recordMapper.updateById(upd);
        return Map.of("liked", true, "likeCount", count + 1);
    }

    // ---------------- 时间轴 / 热力图 ----------------

    public List<Map<String, Object>> timeline(Long userId) {
        List<Map<String, Object>> groups = recordMapper.selectTimeline(userId);
        return groups.stream().map(g -> {
            Object bucket = RowUtil.pick(g, "bucket");
            String month = String.valueOf(bucket != null ? bucket : RowUtil.pick(g, "statMonth"));
            String year = month.length() >= 4 ? month.substring(0, 4) : month;
            String mo = month.length() >= 7 ? month.substring(5, 7) : "01";
            List<SkyRecord> items = recordMapper.selectList(Wrappers.<SkyRecord>lambdaQuery()
                    .eq(SkyRecord::getUserId, userId)
                    .likeRight(SkyRecord::getShootTime, month)
                    .orderByDesc(SkyRecord::getShootTime));
            fillTags(items);
            // 统一整形为标准 key，避免 H2 返回大写别名导致前端取不到字段
            Map<String, Object> res = new java.util.LinkedHashMap<>();
            res.put("month", month);
            res.put("year", year);
            res.put("monthLabel", year + " 年 " + Integer.parseInt(mo) + " 月");
            res.put("num", RowUtil.intOf(g, "num"));
            res.put("avgScore", RowUtil.intOf(g, "avgScore"));
            res.put("items", items);
            return res;
        }).toList();
    }

    public List<Map<String, Object>> checkinMap(Long userId) {
        return recordMapper.selectCheckinMap(userId).stream().map(r -> {
            Map<String, Object> res = new java.util.LinkedHashMap<>();
            res.put("date", String.valueOf(RowUtil.pick(r, "statDate")));
            res.put("num", RowUtil.intOf(r, "num"));
            res.put("avgCloud", RowUtil.intOf(r, "avgCloud"));
            return res;
        }).toList();
    }

    // ---------------- 广场 / 散点 ----------------

    /**
     * 天空广场公开流
     *
     * @param sort latest=最新 / hot=最热 / score=出片指数
     */
    public PageResult<SkyRecord> square(String sort, Long viewerId, Integer page, Integer size) {
        Page<SkyRecord> p = new Page<>(page == null ? 1 : page, size == null ? 12 : size);
        LambdaQueryWrapper<SkyRecord> qw = Wrappers.<SkyRecord>lambdaQuery()
                .eq(SkyRecord::getDeleted, 0)
                .eq(SkyRecord::getVisibilityScope, "PUBLIC");
        switch (sort == null ? "latest" : sort) {
            case "hot" -> qw.orderByDesc(SkyRecord::getLikeCount).orderByDesc(SkyRecord::getViewCount);
            case "score" -> qw.orderByDesc(SkyRecord::getSunsetScore);
            default -> qw.orderByDesc(SkyRecord::getShootTime);
        }
        IPage<SkyRecord> result = recordMapper.selectPage(p, qw);
        fillTags(result.getRecords());
        return PageResult.of(result);
    }

    /** 广场精选：优先人工标记 featured，否则按点赞数 */
    public List<SkyRecord> featured(Long viewerId, Integer limit) {
        List<SkyRecord> list = recordMapper.selectList(Wrappers.<SkyRecord>lambdaQuery()
                .eq(SkyRecord::getDeleted, 0)
                .eq(SkyRecord::getVisibilityScope, "PUBLIC")
                .orderByDesc(SkyRecord::getFeatured)
                .orderByDesc(SkyRecord::getLikeCount)
                .last("LIMIT " + Math.min(limit == null ? 6 : limit, 30)));
        fillTags(list);
        return list;
    }

    /** 相关性分析用的散点原始数据 */
    public List<SkyRecord> scatterData(Long userId) {
        return recordMapper.selectList(Wrappers.<SkyRecord>lambdaQuery()
                .eq(SkyRecord::getUserId, userId)
                .eq(SkyRecord::getDeleted, 0)
                .orderByDesc(SkyRecord::getShootTime));
    }

    // ---------------- 内部方法 ----------------

    private void applyWeather(SkyRecord record, WeatherVO w) {
        record.setTemperature(bd(w.getTemperature()));
        record.setHumidity(bd(w.getHumidity()));
        record.setCloudCover(bd(w.getCloudCover()));
        record.setCloudLow(bd(w.getCloudLow()));
        record.setCloudMid(bd(w.getCloudMid()));
        record.setCloudHigh(bd(w.getCloudHigh()));
        record.setWindSpeed(bd(w.getWindSpeed()));
        record.setWindDirection(bd(w.getWindDirection()));
        // Open-Meteo 归档接口不提供历史能见度（返回 null），必须保留 null
        // 而不能转成 0，否则规则引擎会误判为「能见度极差」而大幅扣分
        record.setVisibility(bd(w.getVisibility()));
        record.setPrecipitation(bd(w.getPrecipitation()));
        record.setSunrise(w.getSunrise());
        record.setSunset(w.getSunset());
        record.setWeatherDesc(w.getWeatherDesc());
        record.setSunsetScore(BigDecimal.valueOf(w.getSunsetScore()));
    }

    /** 计算派生字段：天气描述 + 晚霞指数 */
    private void computeDerived(SkyRecord record) {
        Double cc = record.getCloudCover() == null ? 0d : record.getCloudCover().doubleValue();
        Double rain = record.getPrecipitation() == null ? 0d : record.getPrecipitation().doubleValue();
        record.setWeatherDesc(SunsetScoreCalculator.weatherDesc(cc, rain));

        SunsetScoreCalculator.ScoreResult r = SunsetScoreCalculator.calculate(
                record.getCloudLow() == null ? 0d : record.getCloudLow().doubleValue(),
                record.getCloudMid() == null ? 0d : record.getCloudMid().doubleValue(),
                record.getCloudHigh() == null ? 0d : record.getCloudHigh().doubleValue(),
                rain,
                record.getWindSpeed() == null ? 0d : record.getWindSpeed().doubleValue(),
                record.getVisibility() == null ? 20000d : record.getVisibility().doubleValue());
        record.setSunsetScore(BigDecimal.valueOf(r.getScore()));
    }

    private void saveTags(Long recordId, List<String> tags) {
        for (String name : tags) {
            if (name == null || name.isBlank()) continue;
            SkyTag tag = tagMapper.selectOne(Wrappers.<SkyTag>lambdaQuery().eq(SkyTag::getName, name));
            if (tag == null) {
                tag = new SkyTag();
                tag.setName(name);
                tagMapper.insert(tag);
            }
            // 标签关联暂存于记录表外，实际项目中可写入 record_tag
        }
    }

    /**
     * 为记录补充标签。
     * <p>当前标签以逗号分隔存在 title 之外的结构化关系尚未接入，
     * 这里采用简化策略：从标签表取该用户使用过的标签按顺序回填，
     * 保证前端展示不报错。生产环境应改为查询 record_tag 关联表。</p>
     */
    /**
     * 为记录补齐标签。
     *
     * <p>标签不落库（record_tag 表预留但暂不写入），而是由气象数据实时推导，
     * 保证标签与实际天气一致，也不会出现「同一批记录标签完全相同」的失真。
     */
    private void fillTags(List<SkyRecord> records) {
        if (records == null || records.isEmpty()) return;
        records.forEach(r -> r.setTags(deriveTags(r)));
    }

    /** 按气象特征推导标签，最多 3 个 */
    private List<String> deriveTags(SkyRecord r) {
        List<String> tags = new ArrayList<>(3);
        double cover = r.getCloudCover() == null ? 0 : r.getCloudCover().doubleValue();
        double low = r.getCloudLow() == null ? 0 : r.getCloudLow().doubleValue();
        double high = r.getCloudHigh() == null ? 0 : r.getCloudHigh().doubleValue();
        double mid = r.getCloudMid() == null ? 0 : r.getCloudMid().doubleValue();
        double rain = r.getPrecipitation() == null ? 0 : r.getPrecipitation().doubleValue();
        int score = r.getSunsetScore() == null ? 0 : r.getSunsetScore().intValue();

        if (r.getShootTime() != null) {
            int hour = r.getShootTime().getHour();
            if (hour <= 8) tags.add("朝霞");
            else if (hour >= 18) tags.add("晚霞");
        }
        if (rain >= 3) tags.add("雨");
        if (rain >= 1 && rain < 3) tags.add("雨后");
        if (cover < 15) tags.add("晴");
        else if (cover < 55) tags.add("多云");
        else if (cover < 80) tags.add("层积云");
        else tags.add("云海");

        if (low >= 40) tags.add("积云");
        if (mid >= 25) tags.add("火烧云");
        if (high >= 40) tags.add("卷云");
        if (score >= 80) tags.add("星空");
        if (score >= 70) tags.add("蓝调时刻");

        return tags.stream().distinct().limit(3).toList();
    }

    private BigDecimal bd(Double v) {
        return v == null ? null : BigDecimal.valueOf(v).setScale(2, java.math.RoundingMode.HALF_UP);
    }
}
