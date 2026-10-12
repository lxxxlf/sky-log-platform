package cn.skylog.util;

import lombok.Data;

/**
 * 晚霞出片指数规则引擎
 *
 * <p>核心思想：晚霞的成因是「日落时低角度阳光穿过大气后，只剩红橙波段照亮中高层云底」，
 * 因此必要条件是：</p>
 * <ol>
 *   <li><b>中高层云存在</b>——提供染色介质，且不能把太阳完全遮住</li>
 *   <li><b>无降水</b>——雨水会完全散射掉橙色波段</li>
 *   <li><b>风速适中</b>——风太大云会散，太小云层死板</li>
 *   <li><b>能见度高</b>——低能见度下远景天空灰暗无光</li>
 * </ol>
 */
public class SunsetScoreCalculator {

    /** 低云占比权重反比：低云越多越遮挡夕阳 */
    private static final double LOW_PENALTY = 0.18;
    private static final double MID_WEIGHT = 0.28;
    private static final double HIGH_WEIGHT = 0.17;
    private static final double RAIN_WEIGHT = 0.25;
    private static final double WIND_WEIGHT = 0.15;
    private static final double VISIBILITY_WEIGHT = 0.15;

    public static ScoreResult calculate(Double cloudLow, Double cloudMid, Double cloudHigh,
                                       Double precipitation, Double windSpeed, Double visibility) {
        double cl = nz(cloudLow);
        double cm = nz(cloudMid);
        double ch = nz(cloudHigh);
        double rain = nz(precipitation);
        double wind = nz(windSpeed);
        double vis = visibility == null ? 20000 : visibility;

        // 1. 云结构分（0-100）
        // 中云最优（提供主要染色层），高云次之（增加层次），低云扣分（遮挡）
        double cloudScore = cm * MID_WEIGHT * 3.33 + ch * HIGH_WEIGHT * 3.33 - cl * LOW_PENALTY * 3.33;
        cloudScore = clamp(cloudScore);

        // 2. 降水分（0-100）：0mm 满分，1mm 扣 40 分，之后线性衰减
        double rainScore = clamp(100 - rain * 40);

        // 3. 风速分（0-100）：0~15km/h 理想，之后快速衰减
        double windScore = wind <= 15
                ? 100 - wind * 2
                : Math.max(0, 70 - (wind - 15) * 4);

        // 4. 能见度分（0-100）：20km 以上满分
        double visScore = clamp(vis / 20000.0 * 100);

        double total = cloudScore * 0.45
                + rainScore * RAIN_WEIGHT
                + windScore * WIND_WEIGHT
                + visScore * VISIBILITY_WEIGHT;

        int score = (int) Math.round(clamp(total));

        ScoreResult result = new ScoreResult();
        result.setScore(score);
        result.setLevel(levelOf(score));
        result.setAdvice(adviceOf(score, cl, cm, ch, rain, wind, vis));
        result.setCloudScore((int) Math.round(cloudScore));
        result.setRainScore((int) Math.round(rainScore));
        result.setWindScore((int) Math.round(windScore));
        result.setVisibilityScore((int) Math.round(visScore));
        return result;
    }

    /**
     * 根据云量与降水派生天气描述
     */
    public static String weatherDesc(Double cloudCover, Double precipitation) {
        double cc = nz(cloudCover);
        double p = nz(precipitation);
        if (p > 1.0) return "雨";
        if (cc <= 20) return "晴";
        if (cc <= 60) return "多云";
        return "阴";
    }

    private static String levelOf(int score) {
        if (score >= 80) return "极佳";
        if (score >= 60) return "良好";
        if (score >= 40) return "一般";
        return "较差";
    }

    private static String adviceOf(int score, double cl, double cm, double ch, double rain, double wind, double vis) {
        if (score >= 80) {
            return "中高层云配合极佳，日落前 40 分钟到位，注意高光溢出";
        }
        if (score >= 60) {
            return "云结构不错，日落时会有明显染色，建议提前占位";
        }
        if (score >= 40) {
            if (cl > 60) return "低云偏厚，可能遮挡夕阳，建议改日或等待云隙";
            if (cm < 20 && ch < 20) return "云量不足，染色介质少，难以出彩";
            return "有一些云但层次不足，可以拍但效果有限";
        }
        if (rain > 0) return "有降水，橙色波段会被雨水散射，不建议拍摄";
        if (wind > 25) return "风速过大，云层会被吹散，难以维持形态";
        if (vis < 8000) return "能见度过低，天空灰暗，光线条件差";
        return "云量条件不佳，建议改日再试";
    }

    private static double nz(Double d) {
        return d == null ? 0 : d;
    }

    private static double clamp(double v) {
        return Math.max(0, Math.min(100, v));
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
    }
}
