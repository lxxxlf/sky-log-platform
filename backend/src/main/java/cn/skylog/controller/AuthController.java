package cn.skylog.controller;

import cn.skylog.common.result.Result;
import cn.skylog.common.util.JwtUtil;
import cn.skylog.dto.LoginDTO;
import cn.skylog.dto.RegisterDTO;
import cn.skylog.entity.SysUser;
import cn.skylog.service.AuthService;
import cn.skylog.vo.LoginVO;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@Tag(name = "01-认证管理")
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final JwtUtil jwtUtil;

    @Operation(summary = "登录")
    @PostMapping("/login")
    public Result<LoginVO> login(@Valid @RequestBody LoginDTO dto) {
        return Result.success("登录成功", authService.login(dto));
    }

    @Operation(summary = "注册")
    @PostMapping("/register")
    public Result<LoginVO> register(@Valid @RequestBody RegisterDTO dto) {
        return Result.success("注册成功", authService.register(dto));
    }

    @Operation(summary = "获取当前登录用户信息")
    @GetMapping("/me")
    public Result<SysUser> me(@RequestHeader(value = "Authorization", required = false) String header) {
        Long userId = jwtUtil.requireUserId(header);
        return Result.success(authService.profile(userId));
    }

    @Operation(summary = "更新个人资料")
    @PutMapping("/profile")
    public Result<Void> updateProfile(@RequestHeader(value = "Authorization", required = false) String header,
                                      @RequestBody SysUser patch) {
        Long userId = jwtUtil.requireUserId(header);
        authService.updateProfile(userId, patch);
        return Result.success("资料已更新", null);
    }

    @Operation(summary = "修改密码")
    @PutMapping("/password")
    public Result<Void> updatePassword(@RequestHeader(value = "Authorization", required = false) String header,
                                       @RequestBody Map<String, String> body) {
        Long userId = jwtUtil.requireUserId(header);
        authService.updatePassword(userId, body.get("oldPassword"), body.get("newPassword"));
        return Result.success("密码修改成功", null);
    }

    @Operation(summary = "退出登录")
    @PostMapping("/logout")
    public Result<Void> logout() {
        return Result.success("已退出登录", null);
    }
}
