package cn.skylog.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class ChatDTO {
    @NotBlank(message = "请输入问题")
    private String question;

    /** 可选：当前记录的气象快照，让回答更有针对性 */
    private String context;
}