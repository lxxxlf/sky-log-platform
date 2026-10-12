package cn.skylog.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

/**
 * 天空标签
 */
@Data
@TableName("sky_tag")
public class SkyTag {

    @TableId(type = IdType.AUTO)
    private Long id;

    private String name;
    private String color;
}
