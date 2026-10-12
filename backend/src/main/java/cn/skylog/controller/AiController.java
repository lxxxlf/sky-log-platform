package cn.skylog.controller;

import cn.skylog.common.result.Result;
import cn.skylog.dto.ChatDTO;
import cn.skylog.dto.CaptionDTO;
import cn.skylog.service.AiAssistantService;
import cn.skylog.util.SunsetScoreCalculator;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

/**
 * AI 助手接口
 *
 * 双引擎：配置了 DEEPSEEK_API_KEY 走大模型，否则走本地规则引擎，
 * 两种情况下接口都返回 200，前端无需特殊处理。
 */
@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class AiController {

    private final AiAssistantService aiService;

    /** 问答 */
    @PostMapping("/chat")
    public Result<Map<String, Object>> chat(@RequestBody ChatDTO dto) {
        String answer = aiService.chat(dto.getQuestion(), dto.getContext());

        Map<String, Object> data = new HashMap<>();
        data.put("answer", answer);
        data.put("engine", aiService.engineName());
        data.put("model", aiService.aiAvailable() ? "deepseek-chat" : null);
        data.put("fallback", !aiService.aiAvailable());
        return Result.success(data);
    }

    /** 照片文案生成 */
    @PostMapping("/caption")
    public Result<Map<String, Object>> caption(@RequestBody CaptionDTO dto) {
        // 若前端未传指数，后端按气象字段现算，保证文案与评分一致
        Integer score = dto.getSunsetScore();
        if (score == null) {
            SunsetScoreCalculator.ScoreResult r = SunsetScoreCalculator.calculate(
                    dto.getCloudLow(), dto.getCloudMid(), dto.getCloudHigh(),
                    dto.getPrecipitation(), dto.getWindSpeed(), dto.getVisibility());
            score = r.getScore();
        }
        String desc = aiService.generateCaption(
                dto.getCloudCover(), score, dto.getWeatherDesc(), dto.getCityName());

        Map<String, Object> data = new HashMap<>();
        data.put("caption", desc);
        data.put("sunsetScore", score);
        data.put("engine", aiService.engineName());
        return Result.success(data);
    }

    /** 引擎状态，前端用于展示「AI 引擎：DeepSeek / 规则引擎」 */
    @GetMapping("/status")
    public Result<Map<String, Object>> status() {
        Map<String, Object> data = new HashMap<>();
        data.put("available", aiService.aiAvailable());
        data.put("engine", aiService.engineName());
        return Result.success(data);
    }
}