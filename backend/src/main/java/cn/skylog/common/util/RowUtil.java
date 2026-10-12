package cn.skylog.common.util;

import java.util.Map;

/**
 * SQL 结果Map 取值工具
 *
 * <p>背景：MyBatis 把 {@code resultType="java.util.Map"} 的查询结果放进Map 时，
 * 列别名的大小写行为依赖具体数据库：
 * <ul>
 *   <li>MySQL 保留别名原样（如 {@code avgCloud}）</li>
 *   <li>H2 在部分模式下会把别名转成大写（如 {@code AVGCLOUD}）</li>
 * </ul>
 * 直接 {@code row.get("avgCloud")} 在 H2 下会取到 null，导致所有图表空白。
 * 这里统一做大小写兜底查找，让上层业务代码不必关心数据库差异。
 */
public final class RowUtil {

    private RowUtil() {
    }

    /**
     * 取值，忽略 key 大小写；找不到返回 null
     */
    public static Object pick(Map<String, Object> row, String key) {
        if (row == null || key == null) {
            return null;
        }
        Object v = row.get(key);
        if (v != null) {
            return v;
        }
        for (Map.Entry<String, Object> e : row.entrySet()) {
            if (key.equalsIgnoreCase(e.getKey())) {
                return e.getValue();
            }
        }
        return null;
    }

    /**
     * key 是否存在（忽略大小写）
     */
    public static boolean has(Map<String, Object> row, String key) {
        return pick(row, key) != null;
    }

    /**
     * 取整数值，兼容 Number / String；取不到返回 0
     */
    public static int intOf(Map<String, Object> row, String key) {
        Object o = pick(row, key);
        if (o == null) {
            return 0;
        }
        if (o instanceof Number n) {
            return n.intValue();
        }
        try {
            return Integer.parseInt(o.toString().split("\\.")[0]);
        } catch (Exception e) {
            return 0;
        }
    }
}