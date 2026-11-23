package cn.skylog.common.exception;

import cn.skylog.common.result.Result;
import jakarta.servlet.http.HttpServletRequest;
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

    /** 出错请求的摘要（方法 + URI + 查询串），没有请求上下文时返回空串 */
    private String reqInfo(HttpServletRequest request) {
        if (request == null) return "";
        String qs = request.getQueryString();
        return " [" + request.getMethod() + " " + request.getRequestURI()
                + (qs == null ? "" : "?" + qs) + "]";
    }

    @ExceptionHandler(BusinessException.class)
    public Result<Void> handleBusiness(BusinessException e, HttpServletRequest request) {
        log.warn("业务异常{}: {}", reqInfo(request), e.getMessage());
        return Result.error(e.getCode(), e.getMessage());
    }

    /** 上传文件超过 Spring multipart 限制 → 413（T07：超配额返回 4xx 明确文案） */
    @ExceptionHandler(org.springframework.web.multipart.MaxUploadSizeExceededException.class)
    public Result<Void> handleUploadTooLarge(org.springframework.web.multipart.MaxUploadSizeExceededException e) {
        log.warn("上传文件超过大小限制: {}", e.getMessage());
        return Result.error(413, "图片超过 10MB 上限，请先压缩后再上传");
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public Result<Void> handleValid(MethodArgumentNotValidException e, HttpServletRequest request) {
        FieldError fieldError = e.getBindingResult().getFieldError();
        String msg = fieldError != null ? fieldError.getDefaultMessage() : "参数校验失败";
        log.warn("参数校验失败{}: {}", reqInfo(request), msg);
        return Result.error(400, msg);
    }

    @ExceptionHandler(NoHandlerFoundException.class)
    public Result<Void> handleNotFound(NoHandlerFoundException e) {
        return Result.error(404, "接口不存在: " + e.getRequestURL());
    }

    @ExceptionHandler(Exception.class)
    public Result<Void> handleException(Exception e, HttpServletRequest request) {
        // 先打简要摘要，方便在乱码日志中定位；再打完整堆栈
        log.error("系统异常{}: type={} message={}", reqInfo(request), e.getClass().getName(), e.getMessage());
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
