package cn.skylog.mapper;

import cn.skylog.entity.SkyRecord;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface SkyRecordMapper extends BaseMapper<SkyRecord> {

    /** 概览统计 */
    Map<String, Object> selectSummary(@Param("userId") Long userId);

    /** 按粒度聚合趋势（day / week / month） */
    List<Map<String, Object>> selectCloudTrend(@Param("userId") Long userId, @Param("granularity") String granularity);

    /** 天气类型占比 */
    List<Map<String, Object>> selectWeatherPie(@Param("userId") Long userId);

    /** 月度热力矩阵 */
    List<Map<String, Object>> selectMonthlyData(@Param("userId") Long userId);

    /** 打卡热力图数据 */
    List<Map<String, Object>> selectCheckinMap(@Param("userId") Long userId);

    /** 时间轴聚合 */
    List<Map<String, Object>> selectTimeline(@Param("userId") Long userId);

    /** 年度报告基础统计 */
    Map<String, Object> selectAnnualReport(@Param("userId") Long userId, @Param("year") String year);

    /** 某城市记录数 */
    Integer countByCity(@Param("userId") Long userId, @Param("cityName") String cityName);

    /**
     * 记录最多的城市（按记录数降序，取第一行）
     *
     * <p>之所以不用 selectList + 内存分组：那条路要select 单列 cityName，
     * 而 SkyRecord 带 @TableLogic，只查部分列时 MyBatis-Plus 无法处理逻辑删除，
     * 且 cityName 为 null 的行会构造出null 对象导致空指针。
     * 交给数据库 GROUP BY 更高效也更稳。</p>
     */
    Map<String, Object> selectTopCity(@Param("userId") Long userId);

    IPage<SkyRecord> selectPageWithFilter(Page<SkyRecord> page,
                                         @Param("userId") Long userId,
                                         @Param("cityName") String cityName,
                                         @Param("weatherDesc") String weatherDesc,
                                         @Param("minScore") Double minScore,
                                         @Param("maxScore") Double maxScore,
                                         @Param("keyword") String keyword,
                                         @Param("startDate") String startDate,
                                         @Param("endDate") String endDate);

    /**
     * T06 游标分页（keyset pagination）。
     * 条件：(created_at, id) &lt; (cursorCreatedAt, cursorId)，按 (created_at DESC, id DESC) 排序。
     * 相比 OFFSET 分页，深翻页不会随页码增大而变慢；返回 size+1 条用于判断 hasMore。
     */
    List<SkyRecord> selectByCursor(@Param("userId") Long userId,
                                   @Param("cityName") String cityName,
                                   @Param("weatherDesc") String weatherDesc,
                                   @Param("minScore") Double minScore,
                                   @Param("maxScore") Double maxScore,
                                   @Param("keyword") String keyword,
                                   @Param("startDate") String startDate,
                                   @Param("endDate") String endDate,
                                   @Param("cursorCreatedAt") java.time.LocalDateTime cursorCreatedAt,
                                   @Param("cursorId") Long cursorId,
                                   @Param("limit") Integer limit);

    /** T06：与游标分页同条件的总数（首页统计一次） */
    Long countByFilter(@Param("userId") Long userId,
                       @Param("cityName") String cityName,
                       @Param("weatherDesc") String weatherDesc,
                       @Param("minScore") Double minScore,
                       @Param("maxScore") Double maxScore,
                       @Param("keyword") String keyword,
                       @Param("startDate") String startDate,
                       @Param("endDate") String endDate);
}
