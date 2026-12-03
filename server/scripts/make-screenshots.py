#!/usr/bin/env python3
"""T04 · 用真实演示数据渲染 3 张概览预览图，供 README 展示。

注意：这些是用 demo-records.json（真实气象）绘制的"数据预览图"，
不是浏览器 UI 截图。真实界面截图请按 docs/演示物料清单.md 自行截取覆盖。
"""
import json
from collections import Counter
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = ROOT / "backend" / "src" / "main" / "resources" / "seed" / "demo-records.json"
OUT = ROOT / "docs" / "screenshots"
OUT.mkdir(parents=True, exist_ok=True)

FONT = "C:/Windows/Fonts/msyh.ttc"
BOLD = "C:/Windows/Fonts/msyhbd.ttc"
W, H = 1280, 800
BG = "#f5f7fa"
CARD = "#ffffff"
INK = "#1f2937"
SUB = "#6b7280"
GREEN = "#16a34a"
ORANGE = "#f59e0b"
RED = "#ef4444"
BLUE = "#3b82f6"


def f(size, bold=False):
    try:
        return ImageFont.truetype(BOLD if bold else FONT, size)
    except OSError:
        return ImageFont.load_default()


def card(d, box, radius=14):
    d.rounded_rectangle(box, radius=radius, fill=CARD, outline="#e5e7eb", width=1)


def text(d, xy, s, size=20, color=INK, bold=False):
    d.text(xy, s, font=f(size, bold), fill=color)


def load():
    return json.loads(DATA.read_text(encoding="utf-8"))["records"]


def ring(d, cx, cy, r, pct, color, width=18):
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline="#e5e7eb", width=width)
    if pct > 0:
        d.arc([cx - r, cy - r, cx + r, cy + r], start=-90, end=-90 + 360 * pct, fill=color, width=width)


def home(records):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    text(d, (48, 36), "天空观测台 · 数据概览", 34, INK, True)
    text(d, (48, 84), "数据来源：Open-Meteo 真实历史归档 · 300 条演示记录", 18, SUB)

    scores = [r["sunsetScore"] for r in records]
    cloud = [r["cloudCover"] for r in records]
    kpis = [
        ("记录总数", str(len(records)), "张天空影像", BLUE),
        ("平均出片指数", f"{sum(scores)/len(scores):.1f}", "满分 100", ORANGE),
        ("平均云量", f"{sum(cloud)/len(cloud):.1f}%", "真实气象", GREEN),
        ("极佳出片日", str(sum(1 for s in scores if s >= 80)), "指数 ≥ 80", RED),
    ]
    cw, gap, x0, y0 = 280, 22, 48, 140
    for i, (label, val, sub, col) in enumerate(kpis):
        x = x0 + i * (cw + gap)
        card(d, (x, y0, x + cw, y0 + 130))
        text(d, (x + 20, y0 + 16), label, 17, SUB)
        text(d, (x + 20, y0 + 48), val, 40, col, True)
        text(d, (x + 20, y0 + 100), sub, 15, SUB)

    # 云量趋势折线（每月均值，真实数据）
    card(d, (48, 300, 800, 640))
    text(d, (72, 320), "月度平均云量趋势（真实归档）", 22, INK, True)
    months = {}
    for r in records:
        m = r["shootTime"][:7]
        months.setdefault(m, []).append(r["cloudCover"])
    keys = sorted(months)[:12]
    vals = [sum(months[k]) / len(months[k]) for k in keys]
    px0, py0, pw, ph = 90, 380, 660, 200
    for g in range(5):
        y = py0 + ph - g * ph / 4
        d.line([px0, y, px0 + pw, y], fill="#eef0f3", width=1)
        text(d, (px0 - 44, y - 10), str(g * 25), 13, SUB)
    pts = []
    for i, v in enumerate(vals):
        x = px0 + i * pw / max(1, len(keys) - 1)
        y = py0 + ph - v / 100 * ph
        pts.append((x, y))
        text(d, (x - 16, py0 + ph + 8), keys[i][5:], 12, SUB)
    d.line(pts, fill=BLUE, width=3, joint="curve")
    for x, y in pts:
        d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=BLUE)

    # 天气占比环
    card(d, (824, 300, 1232, 640))
    text(d, (848, 320), "天空类型占比", 22, INK, True)
    cnt = Counter(r["weatherDesc"] for r in records)
    colors = {"晴": ORANGE, "多云": BLUE, "阴": "#8b5cf6", "雨": "#0ea5e9"}
    total = sum(cnt.values())
    cx, cy, rr = 1028, 470, 90
    start = -90
    for k, c in cnt.items():
        pct = c / total
        d.arc([cx - rr, cy - rr, cx + rr, cy + rr], start=start, end=start + 360 * pct,
              fill=colors.get(k, GREEN), width=24)
        start += 360 * pct
    text(d, (cx - 30, cy - 18), f"{total}", 34, INK, True)
    text(d, (cx - 18, cy + 22), "条记录", 14, SUB)
    for i, (k, c) in enumerate(cnt.items()):
        yy = 580 + i * 0
        text(d, (900 + (i % 2) * 160, 582 + (i // 2) * 26), f"{k} {c}", 15, colors.get(k, GREEN))

    text(d, (48, 680), "Sky Log · 数据预览图（非浏览器截图）", 16, SUB)
    img.save(OUT / "home.png", "PNG")
    print("home.png 已生成")


def forecast(records):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    text(d, (48, 36), "晚霞出片指数 · 可解释预测", 34, INK, True)
    text(d, (48, 84), "六因子规则引擎 · 离线可复现 · AI 仅负责解释文案", 18, SUB)

    scores = sorted(r["sunsetScore"] for r in records)
    # 指数分布直方图
    card(d, (48, 140, 760, 640))
    text(d, (72, 162), "300 条记录的出片指数分布", 22, INK, True)
    buckets = Counter(min(9, s // 10) for s in scores)
    px0, py0, pw, ph = 90, 220, 630, 330
    mx = max(buckets.values())
    for i in range(10):
        bx = px0 + i * pw / 10
        v = buckets.get(i, 0)
        bh = v / mx * ph
        col = RED if i >= 8 else (ORANGE if i >= 6 else BLUE)
        d.rectangle([bx + 4, py0 + ph - bh, bx + pw / 10 - 4, py0 + ph], fill=col)
        text(d, (bx + 12, py0 + ph + 10), f"{i*10}", 13, SUB)
    text(d, (72, 600), "得分越高，越接近理想的火烧云条件", 15, SUB)

    # 六因子权重卡
    card(d, (784, 140, 1232, 640))
    text(d, (808, 162), "因子权重", 22, INK, True)
    factors = [("总云量", 30, ORANGE), ("高云占比", 25, RED), ("相对湿度", 15, BLUE),
               ("能见度", 10, GREEN), ("太阳高度角", 10, "#8b5cf6"), ("历史成功率", 10, "#0ea5e9")]
    for i, (name, w, col) in enumerate(factors):
        y = 220 + i * 62
        text(d, (808, y), name, 18, INK)
        text(d, (1120, y), f"{w}%", 18, col, True)
        d.rounded_rectangle([808, y + 30, 1180, y + 42], radius=6, fill="#eef0f3")
        d.rounded_rectangle([808, y + 30, 808 + 372 * w / 30, y + 42], radius=6, fill=col)
    text(d, (48, 680), "Sky Log · 数据预览图（非浏览器截图）", 16, SUB)
    img.save(OUT / "forecast.png", "PNG")
    print("forecast.png 已生成")


def report(records):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    text(d, (48, 36), "年度天空报告", 34, INK, True)
    text(d, (48, 84), "基于 300 条真实气象记录的年度回顾", 18, SUB)

    years = Counter(r["shootTime"][:4] for r in records)
    top_year, top_n = years.most_common(1)[0]
    yrec = [r for r in records if r["shootTime"].startswith(top_year)]
    best = max(yrec, key=lambda r: r["sunsetScore"])
    days = len(set(r["shootTime"][:10] for r in yrec))
    avg = sum(r["sunsetScore"] for r in yrec) / len(yrec)

    stats = [
        (f"{top_year} 年拍摄", f"{len(yrec)} 张", BLUE),
        ("拍摄天数", f"{days} 天", GREEN),
        ("平均出片指数", f"{avg:.1f}", ORANGE),
        ("年度最佳", f"{best['sunsetScore']} 分", RED),
    ]
    for i, (label, val, col) in enumerate(stats):
        x = 48 + i * 290
        card(d, (x, 140, x + 270, 260))
        text(d, (x + 20, 160), label, 17, SUB)
        text(d, (x + 20, 195), val, 36, col, True)

    card(d, (48, 290, 1232, 640))
    text(d, (72, 312), f"{top_year} 年度代表作品", 22, INK, True)
    text(d, (72, 360), best["title"], 26, INK, True)
    text(d, (72, 404), f"拍摄于 {best['cityName']} · {best['shootTime'][:16]}", 17, SUB)
    tags = ["晚霞", "火烧云", "高层云", "最佳构图", f"指数 {best['sunsetScore']}"]
    tx = 72
    for t in tags:
        tw = d.textlength(t, font=f(18))
        d.rounded_rectangle([tx, 460, tx + tw + 32, 502], radius=20, fill="#eef2ff", outline="#c7d2fe")
        text(d, (tx + 16, 470), t, 18, "#4f46e5")
        tx += tw + 46
    text(d, (72, 540), f"全年平均云量 {sum(r['cloudCover'] for r in yrec)/len(yrec):.1f}% · "
                        f"极佳出片 {sum(1 for r in yrec if r['sunsetScore']>=80)} 次", 18, INK)
    text(d, (48, 680), "Sky Log · 数据预览图（非浏览器截图）", 16, SUB)
    img.save(OUT / "report.png", "PNG")
    print("report.png 已生成")


if __name__ == "__main__":
    recs = load()
    home(recs)
    forecast(recs)
    report(recs)
    print("输出目录:", OUT)
