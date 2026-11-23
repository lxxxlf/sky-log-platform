#!/usr/bin/env python3
"""T09 · 六因子晚霞模型回测诊断（只读）

从 backend/src/main/resources/seed/demo-records.json（300 条真实气象演示记录）
复现六因子评分，验证标定门禁：
  - 四档分布（极高≥78 / 较高60-77 / 一般40-59 / 较低<40）都有样本，极高 8~15 天
  - 云结构分（中云归一化因子）最大值 > 55
  - 排序评估：按分数降序取 Top-10 / Top-20 的命中率 precision@K，
    及相对随机基线（规则正样本数 / 样本总数）的提升倍数

固定阈值 70 会把 38/300 判为正例，而规则正样本仅 7 天，threshold precision 失去区分度，
故改用排序评估。注意：标签为规则标注，非人工观测，仅作 sanity check。

与 sunsetScore.ts / SunsetScoreCalculator.java / seed.mjs 公式完全一致。
用法：python scripts/analyze-score.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
RECORDS = ROOT / "backend" / "src" / "main" / "resources" / "seed" / "demo-records.json"

WEIGHTS = {"cloudMid": 0.32, "highRatio": 0.14, "lowClear": 0.10,
           "visibility": 0.10, "solar": 0.10, "success": 0.24}
VIS_FULL = 8000

records = json.loads(RECORDS.read_text(encoding="utf-8"))["records"]


def clamp01(v):
    return max(0.0, min(1.0, v))


def solar_from_date(date):
    mm = int(date[5:7])
    doy = (mm - 1) * 30 + 15
    return (math_cos(2 * 3.141592653589793 * (doy - 172) / 365) + 1) / 2


def math_cos(x):
    import math
    return math.cos(x)


def factors(r):
    cl = r["cloudLow"]
    cm = r["cloudMid"]
    ch = r["cloudHigh"]
    pr = r["precipitation"]
    vis = r["visibility"]
    solar = solar_from_date(r["sourceDate"])
    total = cl + cm + ch
    return {
        "cloudMid": clamp01(1 - abs(cm - 57) / 60),
        "highRatio": clamp01(1 - abs(ch / total - 0.32) / 0.35) if total > 0 else 0.5,
        "lowClear": clamp01(1 - cl / 70),
        "visibility": clamp01(vis / VIS_FULL),
        "solar": 0.65 + solar * 0.35,
        "success": clamp01(1 - pr * 0.6),
    }


def score_of(r):
    f = factors(r)
    return round(clamp01(sum(f[k] * w for k, w in WEIGHTS.items())) * 100)


scores = [score_of(r) for r in records]
n = len(scores)
buckets = {
    "极高(>=78)": sum(1 for s in scores if s >= 78),
    "较高(60-77)": sum(1 for s in scores if 60 <= s < 78),
    "一般(40-59)": sum(1 for s in scores if 40 <= s < 60),
    "较低(<40)": sum(1 for s in scores if s < 40),
}
print(f"样本数: {n}")
print(f"分数范围 min={min(scores)} max={max(scores)} avg={sum(scores)/n:.1f}")
print("四档分布:", "  ".join(f"{k}={v}" for k, v in buckets.items()))

# 门禁1：四档齐全 + 极高 8~15
gate1 = all(v > 0 for v in buckets.values()) and 8 <= buckets["极高(>=78)"] <= 15
print(f"门禁1 四档齐全且极高∈[8,15]: {'PASS' if gate1 else 'FAIL'}")

# 门禁2：云结构分（中云归一化因子 ×100）最大值 > 55
cloud_scores = [factors(r)["cloudMid"] * 100 for r in records]
cmax = max(cloud_scores)
print(f"云结构分 min={min(cloud_scores):.1f} max={cmax:.1f} avg={sum(cloud_scores)/n:.1f}")
print(f"门禁2 云结构分最大值>55: {'PASS' if cmax > 55 else 'FAIL'} (实测 {cmax:.1f})")

# 门禁3：排序评估。标签为规则标注，非人工观测，仅作 sanity check。
# 规则标签 = 降水为 0 且中云适中(45~75) 且低云<30 的日子（物理上确易出片）。
def rule_label(r):
    return r["precipitation"] == 0 and 45 <= r["cloudMid"] <= 75 and r["cloudLow"] < 30


n_pos = sum(1 for r in records if rule_label(r))
baseline = n_pos / n
# 同分按 seed 中的 id 顺序打破平局，保证结果确定可复现
ranked = sorted(range(n), key=lambda i: (-scores[i], i))
print("排序评估（标签为规则标注，非人工观测，仅作 sanity check）")
print(f"规则正样本={n_pos}/{n}  随机基线 precision={baseline:.3f} ({baseline*100:.1f}%)")
p_at_k = {}
for k in (10, 20):
    hits = [records[i] for i in ranked[:k] if rule_label(records[i])]
    p = len(hits) / k
    p_at_k[k] = p
    print(f"Top-{k}: 命中={len(hits)}  precision@{k}={p:.3f}  基线提升={p/baseline:.1f}x")
    print(f"  命中日期: {', '.join(r['sourceDate'] for r in hits) or '无'}")
gate3 = all(p > baseline for p in p_at_k.values())
print(f"门禁3 precision@10/@20 均高于随机基线: {'PASS' if gate3 else 'FAIL'}")

# 首页「极佳出片日」= 极高档天数
print(f"首页极佳出片日显示值: {buckets['极高(>=78)']} (非 0 即达标)")

if not (gate1 and cmax > 55 and gate3 and buckets["极高(>=78)"] > 0):
    raise SystemExit(1)
print("全部门禁 PASS")
