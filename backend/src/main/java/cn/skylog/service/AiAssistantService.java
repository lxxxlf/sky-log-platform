package cn.skylog.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

/**
 * AI 助手服务 —— 双引擎设计
 *
 * 引擎 A：DeepSeek 大模型（配置了 API Key 时启用）
 * 引擎 B：本地规则引擎 + 模板（始终可用，兜底）
 *
 * 设计意图：答辩现场断网或 Key 额度耗尽时，系统仍能给出完整可用的回答，
 * 不会因为外部依赖失败而白屏或报错。
 */
@Slf4j
@Service
public class AiAssistantService {

    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final boolean enabled;
    private final String apiKey;
    private final String model;
    private final String baseUrl;

    public AiAssistantService(RestClient.Builder builder,
                              ObjectMapper objectMapper,
                              @Value("${sky.ai.enabled:true}") boolean enabled,
                              @Value("${sky.ai.api-key:}") String apiKey,
                              @Value("${sky.ai.model:deepseek-chat}") String model,
                              @Value("${sky.ai.base-url:https://api.deepseek.com}") String baseUrl) {
        this.restClient = builder.baseUrl(baseUrl).build();
        this.objectMapper = objectMapper;
        this.enabled = enabled;
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.model = model;
        this.baseUrl = baseUrl;
    }

    /** Key 是否已配置，用于前端展示「AI 引擎」状态 */
    public boolean aiAvailable() {
        return enabled && !apiKey.isEmpty();
    }

    public String engineName() {
        return aiAvailable() ? "DeepSeek" : "规则引擎";
    }

    /**
     * 天空知识问答
     *
     * @param question用户问题
     * @param context 可选上下文，如当前记录的气象快照，帮助模型给出针对性回答
     */
    public String chat(String question, String context) {
        if (aiAvailable()) {
            try {
                return callDeepSeek(buildMessages(question, context));
            } catch (Exception e) {
                log.warn("DeepSeek 调用失败，降级到规则引擎：{}", e.getMessage());
            }
        }
        return ruleBasedAnswer(question);
    }

    /**
     * 为照片生成 poetic描述文案
     */
    public String generateCaption(Double cloudCover, Integer score, String weatherDesc, String cityName) {
        if (aiAvailable()) {
            String prompt = String.format(
                    "请为这张天空照片写一段 40~60 字的中文描述，用于摄影作品配文。"
                            + "已知信息：拍摄地 %s，云量 %.0f%%，晚霞出片指数 %d 分，天气 %s。"
                            + "要求：散文式、有画面感、不夸张堆砌形容词、不要引号、不要解释创作过程。",
                    cityName == null || cityName.isBlank() ? "未知地点" : cityName,
                    cloudCover == null ? 0 : cloudCover,
                    score == null ? 0 : score,
                    weatherDesc == null ? "未知" : weatherDesc);
            try {
                String text = callDeepSeek(List.of(
                        Map.of("role", "system", "content", "你是一位擅长写天空散文的专业摄影师。"),
                        Map.of("role", "user", "content", prompt)));
                if (!text.isBlank()) {
                    return text.trim();
                }
            } catch (Exception e) {
                log.warn("DeepSeek 文案生成失败，使用模板：{}", e.getMessage());
            }
        }
        return captionTemplate(cloudCover, score, cityName);
    }

    private List<Map<String, String>> buildMessages(String question, String context) {
        String system = """
                你是一位天空摄影与气象知识顾问，服务于一个「天空状态记录与可视化平台」。
                用户的每张照片都绑定了拍摄时刻的气象数据（温度、湿度、各层云量、风速、能见度、降水）
                以及系统计算的「晚霞出片指数」。

                回答要求：
                1. 用简体中文，语气自然专业，不要像念文档。
                2. 结合气象原理解释，例如云层结构如何影响晚霞颜色与形态。
                3. 给可执行的拍摄建议（时间、机位、参数、避开什么情况）。
                4. 控制在 200 字以内，除非用户明确要求展开。
                5. 不确定的信息要说不确定，不要编造具体数据。
                """;
        String user = (context == null || context.isBlank())
                ? question
                : question + "\n\n[当前记录上下文]\n" + context;

        return List.of(
                Map.of("role", "system", "content", system),
                Map.of("role", "user", "content", user));
    }

    private String callDeepSeek(List<Map<String, String>> messages) throws Exception {
        Map<String, Object> body = Map.of(
                "model", model,
                "messages", messages,
                "temperature", 0.7,
                "max_tokens", 800,
                "stream", false);

        String raw = restClient.post()
                .uri("/v1/chat/completions")
                .contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + apiKey)
                .body(body)
                .retrieve()
                .body(String.class);

        if (raw == null || raw.isBlank()) {
            throw new IllegalStateException("DeepSeek 返回空响应");
        }
        JsonNode root = objectMapper.readTree(raw);
        JsonNode node = root.path("choices").path(0).path("message").path("content");
        if (node.isMissingNode() || node.asText().isBlank()) {
            throw new IllegalStateException("DeepSeek 响应格式异常");
        }
        return node.asText();
    }

    // ---------------- 规则引擎兜底 ----------------

    private String ruleBasedAnswer(String question) {
        String q = question == null ? "" : question;
        if (containsAny(q, "晚霞", "火烧云", "夕阳", "日落")) {
            return "晚霞能否出现，核心取决于日落前后的云层结构。\n\n"
                    + "· 中云（卷云、卷层云）负责造型，是「火烧云」的主角；\n"
                    + "· 高云（卷云）负责晕染，能把霞光铺成大面积渐变；\n"
                    + "· 低云（积云、层积云）会挡住视线，太厚就看不到霞光了。\n\n"
                    + "实践建议：提前 1~2 小时查云量，低云少、中高云多的傍晚最容易出大片。"
                    + "系统里的「晚霞出片指数」正是按这个逻辑算的，可以直接看那几天的指数排名。\n\n"
                    + "（提示：AI 大模型未配置，当前由本地规则引擎回答。配置 DeepSeek API Key 后可获得更自然的解读。）";
        }
        if (containsAny(q, "云量", "云", "阴天", "晴天")) {
            return "云量按百分比估算，其中低云对天空「通透度」影响最大，中云决定能不能看到霞光层次。\n\n"
                    + "经验参考：\n"
                    + "· 总云量 < 20%：晴或少云，适合拍星空、日落时分的侧逆光剪影\n"
                    + "· 20%~60%：最适合拍摄天空，层次丰富\n"
                    + "· > 80%：阴天，云层厚实，适合拍云海、雾凇类题材\n\n"
                    + "在「数据分析 → 云量趋势」里可以查看你长期记录下的云量曲线，找到自己当地的最佳拍摄窗口。";
        }
        if (containsAny(q, "参数", "曝光", "光圈", "ISO", "相机", "拍摄设置")) {
            return "拍摄天空的基础参数参考：\n\n"
                    + "· 曝光：对准最亮的高光区域测光，再压 1~1.5 档保住高光细节\n"
                    + "· 光圈：f/8~f/11 保证整个天空景深一致\n"
                    + "· ISO：100~400，噪点越低越干净\n"
                    + "· 快门：看云移动速度，快门越慢云越糊；想拉丝就反过来调慢\n"
                    + "· 白平衡：日落建议 5000~6500K，偏暖更出味\n\n"
                    + "更多参数组合和拍摄技巧在「知识库」里按分类查看。";
        }
        if (containsAny(q, "预报", "预测", "未来", "明晚", "今晚")) {
            return "「智能助手 → 晚霞预测」会调用 Open-Meteo 未来 7 天预报，"
                    + "结合云量、降水、风速给出逐日出片概率评分，并标出最佳拍摄日。\n\n"
                    + "预报数据来自 Open-Meteo，免费且无需 Key。历史照片的实拍数据则通过归档接口自动回填。";
        }
        return "我可以帮你分析天空照片与气象数据的关系，比如：\n\n"
                + "· 为什么这天没有晚霞？（分析云层结构与出片指数）\n"
                + "· 什么样的云最容易出大片？\n"
                + "· 拍摄晚霞的参数怎么设？\n"
                + "· 未来几天哪晚最适合去拍？\n\n"
                + "（提示：AI 大模型未配置，当前由本地规则引擎回答。配置 DeepSeek API Key 后可获得更自然的解读。）";
    }

    private String captionTemplate(Double cloudCover, Integer score, String cityName) {
        String place = (cityName == null || cityName.isBlank()) ? "这片天空" : cityName + "的天空";
        int s = score == null ? 0 : score;
        if (s >= 80) {
            return place + "烧了一整晚。云层被落日点燃，从暖橙一路烧到深紫，"
                    + "这是值得反复回看的那种光。";
        }
        if (s >= 60) {
            return place + "的霞光铺得很稳，色调从金黄过渡到藕粉，层次分明的一晚。";
        }
        if (s >= 40) {
            return place + "云量给了些零散光影，虽不算惊艳，但胜在安静。";
        }
        return place + "云层厚实，天色偏灰。不是出片的日子，但阴天的光也有它自己的味道。";
    }

    private boolean containsAny(String text, String... keywords) {
        String lower = text.toLowerCase();
        for (String k : keywords) {
            if (lower.contains(k.toLowerCase())) {
                return true;
            }
        }
        return false;
    }
}