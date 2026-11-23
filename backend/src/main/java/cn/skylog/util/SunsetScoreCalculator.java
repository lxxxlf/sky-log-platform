package cn.skylog.util;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

/**
 * T09 六因子晚霞出片指数规则引擎（Java 镜像）。
 *
 * <p>六因子：中云量 / 高云层次 / 低云通透 / 能见度 / 太阳高度角季节 / 无降水成功率。
 * 与前端 BFF 的 {@code server/src/services/sunsetScore.ts} 及种子脚本
 * {@code server/scripts/seed.mjs} 公式完全一致，权重由真实样本标定得到。</p>
 *
 * <p>保留原 {@code calculate(cloudLow, cloudMid, cloudHigh, precipitation, windSpeed, visibility)}
 * 签名以兼容全部现有调用点；内部改用六因子。缺因子按 0.5 归因并记入 missing，
 * 置信度随缺失数降级（分数向 50 收缩）。每一因子可通过 factors 列表溯源。</p>
 */
public class SunsetScoreCalculator {

    /** 六因子权重（和为 1.0） */
    private static final double W_CLOUD_MID = 0.32;
    private static final double W_HIGH_RATIO = 0.14;
    private static final double W_LOW_CLEAR = 0.10;
    private static final double W_VISIBILITY = 0.10;
    private static final double W_SOLAR = 0.10;
    private static final double W_SUCCESS = 0.24;
    /** 能见度满分阈值（米）：晚霞看云底，8km 即满，破除「云多→能见度低」负相关 */
    private static final double VIS_FULL_M = 8000.0;

    private static double clamp01(double v) {
        if (Double.isNaN(v) || Double.isInfinite(v)) return 0.5;
        return Math.max(0.0, Math.min(1.0, v));
    }

    /** 单因子归一化，返回 0-1（越大越利于晚霞） */
    private static double normalize(String key, double raw, double cloudLow, double cloudMid, double cloudHigh) {
        switch (key) {
            case "cloudMid":
                return clamp01(1 - Math.abs(raw - 57) / 60);
            case "highRatio": {
                double total = cloudLow + cloudMid + cloudHigh;
                if (total <= 0) return 0.5;
                return clamp01(1 - Math.abs(raw / total - 0.32) / 0.35);
            }
            case "lowClear":
                return clamp01(1 - raw / 70);
            case "visibility":
                return clamp01(raw / VIS_FULL_M);
            case "solar":
                return 0.65 + clamp01(raw) * 0.35;
            case "success":
                return clamp01(1 - raw * 0.6);
            default:
                return 0.5;
        }
    }

    /** 置信度：无缺失=1，每缺一个降 0.12，下限 0.4 */
    private static double confidenceOf(int missing) {
        return Math.max(0.4, 1 - missing * 0.12);
    }

    /**
     * 六因子评分（兼容旧签名）。
     * 因签名不含日期，太阳高度角因子按中性 0.5 近似（对应季节中等的 0.825）。
     */
    public static ScoreResult calculate(Double cloudLow, Double cloudMid, Double cloudHigh,
                                        Double precipitation, Double windSpeed, Double visibility) {
        double cl = nz(cloudLow), cm = nz(cloudMid), ch = nz(cloudHigh);
        double pr = nz(precipitation), vis = visibility == null ? VIS_FULL_M : visibility;

        // 六因子原始值（null 视为缺失 → 0.5 归因）；本签名下 solar 恒有中性值
        double solarRaw = 0.5;
        double[] raws = {cm, ch, cl, vis, solarRaw, pr};
        String[] keys = {"cloudMid", "highRatio", "lowClear", "visibility", "solar", "success"};
        double[] weights = {W_CLOUD_MID, W_HIGH_RATIO, W_LOW_CLEAR, W_VISIBILITY, W_SOLAR, W_SUCCESS};

        double weightedSum = 0, presentWeight = 0, missingCount = 0;
        List<Factor> factors = new ArrayList<>();
        for (int i = 0; i < keys.length; i++) {
            String key = keys[i];
            // 逐因子判断缺失：本签名中四个气象量各自可空，solar 由中性值兜底不缺
            boolean thisMissing;
            switch (key) {
                case "cloudMid": thisMissing = cloudMid == null; break;
                case "highRatio": thisMissing = cloudHigh == null; break;
                case "lowClear": thisMissing = cloudLow == null; break;
                case "visibility": thisMissing = visibility == null; break;
                case "solar": thisMissing = false; break; // 由中性值兜底
                case "success": thisMissing = precipitation == null; break;
                default: thisMissing = true;
            }
            double value = thisMissing ? 0.5 : normalize(key, raws[i], cl, cm, ch);
            if (thisMissing) {
                missingCount++;
            } else {
                weightedSum += value * weights[i];
                presentWeight += weights[i];
            }
            Double rawOut = thisMissing ? null : round4(raws[i]);
            factors.add(new Factor(key, rawOut, round4(value), weights[i], thisMissing));
        }

        double confidence = confidenceOf((int) missingCount);
        double base = presentWeight > 0 ? weightedSum / presentWeight : 0.5;
        int score = (int) Math.round(clamp01(base * confidence + 0.5 * (1 - confidence)) * 100);

        ScoreResult result = new ScoreResult();
        result.setScore(score);
        result.setLevel(levelOf(score));
        result.setAdvice(adviceOf(score));
        result.setConfidence(round4(confidence));
        result.setMissing((int) missingCount);
        result.setFactors(factors);
        // 兼容旧字段：cloudScore 映射为中云归一分 ×100，其余保留合理值
        result.setCloudScore((int) Math.round(normalize("cloudMid", cm, cl, cm, ch) * 100));
        result.setRainScore((int) Math.round(normalize("success", pr, cl, cm, ch) * 100));
        result.setWindScore((int) Math.round(normalize("lowClear", cl, cl, cm, ch) * 100));
        result.setVisibilityScore((int) Math.round(normalize("visibility", vis, cl, cm, ch) * 100));
        return result;
    }

    /** 根据云量与降水派生天气描述 */
    public static String weatherDesc(Double cloudCover, Double precipitation) {
        double cc = nz(cloudCover);
        double p = nz(precipitation);
        if (p > 1.0) return "雨";
        if (cc <= 20) return "晴";
        if (cc <= 60) return "多云";
        return "阴";
    }

    private static String levelOf(int score) {
        if (score >= 78) return "极高";
        if (score >= 60) return "较高";
        if (score >= 40) return "一般";
        return "较低";
    }

    private static String adviceOf(int score) {
        if (score >= 78) return "中高层云配合极佳，日落前 40 分钟到位，注意高光溢出";
        if (score >= 60) return "云结构不错，日落时会有明显染色，建议提前占位";
        if (score >= 40) return "有一些云但层次不足，可以拍但效果有限";
        return "云量条件不佳，建议改日再试";
    }

    private static double nz(Double d) {
        return d == null ? 0 : d;
    }

    private static double round4(double v) {
        return Math.round(v * 10000.0) / 10000.0;
    }

    @Data
    public static class Factor {
        private final String key;
        private final Double raw;
        private final double value;
        private final double weight;
        private final boolean missing;

        public Factor(String key, Double raw, double value, double weight, boolean missing) {
            this.key = key;
            this.raw = raw;
            this.value = value;
            this.weight = weight;
            this.missing = missing;
        }
    }

    @Data
    public static class ScoreResult {
        private int score;
        private String level;
        private String advice;
        private int cloudScore;
        private int rainScore;
        private int windScore;
        private int visibilityScore;
        /** T09 新增：置信度 0-1 */
        private double confidence;
        /** T09 新增：缺失因子数 */
        private int missing;
        /** T09 新增：六因子溯源明细 */
        private List<Factor> factors;
    }
}
