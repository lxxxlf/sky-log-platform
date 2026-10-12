package cn.skylog.dto;

import lombok.Data;

/**
 * 生成照片描述文案所需的气象参数，全部可选，
 * 缺失时后端会按已有字段补算或使用默认描述。
 */
@Data
public class CaptionDTO {
    private Double cloudCover;
    private Double cloudLow;
    private Double cloudMid;
    private Double cloudHigh;
    private Double precipitation;
    private Double windSpeed;
    private Double visibility;

    /** 前端已算好的出片指数；不传则后端按气象字段现算 */
    private Integer sunsetScore;
    private String weatherDesc;
    private String cityName;
}