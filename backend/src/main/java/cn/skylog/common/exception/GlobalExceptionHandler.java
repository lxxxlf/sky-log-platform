package cn.skylog.common.exception;

import cn.skylog.common.result.Result;
import lombok.extern.slf4j.Slf4j;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.NoHandlerFoundException;

/**
 * 全局异常处理
 */
@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(BusinessException.class)
    public Result<Void> handleBusiness(BusinessException e) {
        return Result.error(e.getCode(), e.getMessage());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public Result<Void> handleValid(MethodArgumentNotValidException e) {
        FieldError fieldError = e.getBindingResult().getFieldError();
        String msg = fieldError != null ? fieldError.getDefaultMessage() : "参数校验失败";
        return Result.error(400, msg);
    }

    @ExceptionHandler(NoHandlerFoundException.class)
    public Result<Void> handleNotFound(NoHandlerFoundException e) {
        return Result.error(404, "接口不存在: " + e.getRequestURL());
    }

    @ExceptionHandler(Exception.class)
    public Result<Void> handleException(Exception e) {
        // 先打简要摘要，方便在乱码日志中定位；再打完整堆栈
        log.error("系统异常: type={} message={}", e.getClass().getName(), e.getMessage());
        log.error("系统异常堆栈", e);
        // 开发期（debug=true）把根因回传前端，方便联调；生产环境仅提示通用文案
        boolean debug = Boolean.parseBoolean(System.getProperty("spring.profiles.active", "").contains("debug")
                ? "true" : "false");
        String message = debug
                ? (e.getClass().getSimpleName() + ": " + e.getMessage())
                : "系统繁忙，请稍后重试";
        return Result.error(message);
    }
}
