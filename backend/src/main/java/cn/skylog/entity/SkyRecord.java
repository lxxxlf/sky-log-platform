package cn.skylog.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 天空记录（核心实体）
 *
 * <p>气象字段（温度/湿度/云量分项/风速/能见度/降水）全部独立成列，
 * 而不是塞进一个 JSON 字段——这样所有趋势图表可以直接用 SQL 聚合。</p>
 */
@Data
@TableName("sky_record")
public class SkyRecord {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long userId;
    private String title;
    private String description;
    private String imageUrl;

    /** 拍摄时间（来自 EXIF 或手动选择） */
    private LocalDateTime shootTime;

    private Long pointId;
    private String cityName;
    private BigDecimal latitude;
    private BigDecimal longitude;
    private String coordSystem;

    // ---- 气象快照 ----
    private BigDecimal temperature;
    private BigDecimal humidity;
    private BigDecimal cloudCover;
    private BigDecimal cloudLow;
    private BigDecimal cloudMid;
    private BigDecimal cloudHigh;
    private BigDecimal windSpeed;
    private BigDecimal windDirection;
    private BigDecimal visibility;
    private BigDecimal precipitation;
    private LocalDateTime sunrise;
    private LocalDateTime sunset;
    private String weatherDesc;

    /** 规则引擎计算的晚霞出片指数 0-100 */
    private BigDecimal sunsetScore;

    /** DeepSeek 生成的描述文案 */
    private String aiCaption;

    /** 原始气象响应快照，便于回溯 */
    private String weatherJson;

    /** SUCCESS / FAIL，失败可后台重试 */
    private String fetchStatus;

    /** PUBLIC / PRIVATE */
    private String visibilityScope;

    private Integer featured;
    private Integer likeCount;
    private Integer viewCount;

    @TableLogic
    private Integer deleted;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updatedAt;

    /** 标签列表，非数据库字段 */
    @TableField(exist = false)
    private List<String> tags;

    /** 当前用户是否已点赞，非数据库字段 */
    @TableField(exist = false)
    private Boolean liked;
}
