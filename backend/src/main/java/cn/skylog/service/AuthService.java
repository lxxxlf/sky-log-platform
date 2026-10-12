package cn.skylog.service;

import cn.skylog.common.exception.BusinessException;
import cn.skylog.common.util.JwtUtil;
import cn.skylog.dto.LoginDTO;
import cn.skylog.dto.RegisterDTO;
import cn.skylog.entity.SysUser;
import cn.skylog.mapper.SysUserMapper;
import cn.skylog.vo.LoginVO;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final SysUserMapper userMapper;
    private final JwtUtil jwtUtil;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    public LoginVO login(LoginDTO dto) {
        SysUser user = userMapper.selectOne(Wrappers.<SysUser>lambdaQuery()
                .eq(SysUser::getUsername, dto.getUsername()));
        if (user == null || !encoder.matches(dto.getPassword(), user.getPassword())) {
            throw new BusinessException("用户名或密码错误");
        }
        if (user.getStatus() != null && user.getStatus() == 0) {
            throw new BusinessException("账号已被禁用，请联系管理员");
        }
        String token = jwtUtil.generateToken(user.getId(), user.getUsername(), user.getRole());
        user.setPassword(null);
        LoginVO vo = new LoginVO();
        vo.setToken(token);
        vo.setUser(user);
        return vo;
    }

    public LoginVO register(RegisterDTO dto) {
        Long exists = userMapper.selectCount(Wrappers.<SysUser>lambdaQuery()
                .eq(SysUser::getUsername, dto.getUsername()));
        if (exists > 0) {
            throw new BusinessException("该用户名已被注册");
        }
        SysUser user = new SysUser();
        user.setUsername(dto.getUsername());
        user.setPassword(encoder.encode(dto.getPassword()));
        user.setNickname(dto.getNickname() == null || dto.getNickname().isBlank()
                ? dto.getUsername() : dto.getNickname());
        user.setRole("USER");
        user.setStatus(1);
        userMapper.insert(user);

        user.setPassword(null);
        LoginVO vo = new LoginVO();
        vo.setToken(jwtUtil.generateToken(user.getId(), user.getUsername(), user.getRole()));
        vo.setUser(user);
        return vo;
    }

    public SysUser profile(Long userId) {
        SysUser user = userMapper.selectById(userId);
        if (user == null) {
            throw new BusinessException("用户不存在");
        }
        user.setPassword(null);
        return user;
    }

    public void updateProfile(Long userId, SysUser patch) {
        SysUser user = new SysUser();
        user.setId(userId);
        user.setNickname(patch.getNickname());
        user.setEmail(patch.getEmail());
        user.setPhone(patch.getPhone());
        user.setBio(patch.getBio());
        user.setAvatar(patch.getAvatar());
        userMapper.updateById(user);
    }

    public void updatePassword(Long userId, String oldPwd, String newPwd) {
        SysUser user = userMapper.selectById(userId);
        if (user == null || !encoder.matches(oldPwd, user.getPassword())) {
            throw new BusinessException("原密码错误");
        }
        if (newPwd == null || newPwd.length() < 6) {
            throw new BusinessException("新密码至少 6 位");
        }
        SysUser upd = new SysUser();
        upd.setId(userId);
        upd.setPassword(encoder.encode(newPwd));
        userMapper.updateById(upd);
    }
}
