package cn.skylog.dto;

import cn.skylog.common.util.FlexibleLocalDateTimeDeserializer;
import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 新增天空记录
 *
 * <p>气象字段设计为「可选」：如果前端已经拿到（模拟或未来加 Key）就直接传；
 * 如果没传，后端会按 shootTime + 经纬度 调 Open-Meteo 自动补全。</p>
 */
@Data
public class CreateRecordDTO {

    private String title;
    private String description;

    @NotNull(message = "拍摄时间不能为空")
    @JsonDeserialize(using = FlexibleLocalDateTimeDeserializer.class)
    private LocalDateTime shootTime;

    private String cityName;
    private BigDecimal latitude;
    private BigDecimal longitude;
    private String coordSystem = "GCJ02";
    private Long pointId;
    private List<String> tags;
    private String visibilityScope = "PUBLIC";

    // 气象数据：不传则后端自动拉取
    private BigDecimal temperature;
    private BigDecimal humidity;
    private BigDecimal cloudCover;
    private BigDecimal cloudLow;
    private BigDecimal cloudMid;
    private BigDecimal cloudHigh;
    private BigDecimal windSpeed;
    private BigDecimal visibility;
    private BigDecimal precipitation;
}
