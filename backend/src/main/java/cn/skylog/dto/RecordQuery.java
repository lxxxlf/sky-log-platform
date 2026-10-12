package cn.skylog.dto;

import lombok.Data;

@Data
public class RecordQuery {
    private Integer page = 1;
    private Integer size = 12;
    private String cityName;
    private String weatherDesc;
    private Double minScore;
    private Double maxScore;
    private String keyword;
    private String startDate;
    private String endDate;
    private String visibilityScope;
}
