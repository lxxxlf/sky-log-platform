package cn.skylog.vo;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 气象数据快照
 */
@Data
public class WeatherVO {
    private LocalDateTime time;
    private Double temperature;
    private Double humidity;
    private Double cloudCover;
    private Double cloudLow;
    private Double cloudMid;
    private Double cloudHigh;
    private Double windSpeed;
    private Double windDirection;
    private Double visibility;
    private Double precipitation;
    private LocalDateTime sunrise;
    private LocalDateTime sunset;
    private String weatherDesc;
    private Integer sunsetScore;
    private String sunsetLevel;
    private String advice;
}
