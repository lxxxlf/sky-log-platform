package cn.skylog.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 拍摄点
 */
@Data
@TableName("shooting_point")
public class ShootingPoint {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long userId;
    private String name;
    private String cityName;
    private String province;
    private BigDecimal latitude;
    private BigDecimal longitude;

    /** GCJ02（高德）/ WGS84（国际坐标） */
    private String coordSystem;

    private String address;
    private Integer isDefault;

    @TableLogic
    private Integer deleted;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;

    /** 非数据库字段：该点记录数与平均指数 */
    @TableField(exist = false)
    private Integer count;
    @TableField(exist = false)
    private Integer avgScore;
}
