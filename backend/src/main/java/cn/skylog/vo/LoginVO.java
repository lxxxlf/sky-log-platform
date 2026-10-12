package cn.skylog.vo;

import cn.skylog.entity.SysUser;
import lombok.Data;

@Data
public class LoginVO {
    private String token;
    private SysUser user;
}
