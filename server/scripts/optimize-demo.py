#!/usr/bin/env python3
"""T02 · 生成 24 张演示天空 WebP（主图 1280x800 + 缩略 400x250）

图片来源（按优先级）：
  1. seed/photos-raw/ 下的真实天空照片（Unsplash License，免费商用）——默认且推荐。
     由 download-photos.py 下载，中间素材已在 .gitignore 排除，不进仓库。
  2. 若 photos-raw 为空/缺失，回退到程序化绘制（PIL 渐变天空），并在 manifest
     标注来源为程序化生成。回退仅为离线兜底，正常演示应使用真实照片。

 manifest 如实记录每张图的来源 photo id、原始 URL 与许可，详见 docs/credits.md。

用法：python scripts/optimize-demo.py [--check]
  --check  只校验现有产物（数量/尺寸/体积），不重新生成
"""
import json
import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent.parent
OUT_DIR = ROOT / "frontend" / "public" / "demo"
RAW_DIR = Path(__file__).resolve().parent.parent / "seed" / "photos-raw"
MANIFEST = OUT_DIR / "manifest.json"
COUNT = 24
MAIN_SIZE = (1280, 800)
THUMB_SIZE = (400, 250)

# 与 download-photos.py 的 PHOTO_IDS 顺序一致，用于 manifest 溯源
PHOTO_IDS = [
    "photo-1534088568595-a066f410bcda", "photo-1504608524841-42fe6f032b4b",
    "photo-1490750967868-88aa4486c946", "photo-1500534623283-312aade485b7",
    "photo-1470252649378-9c29740c9fa8", "photo-1470071459604-3b5ec3a7fe05",
    "photo-1507525428034-b723cf961d3e", "photo-1518837695005-2083093ee35b",
    "photo-1533105079780-92b9be482077", "photo-1500534314209-a25ddb2bd429",
    "photo-1472214103451-9374bd1c798e", "photo-1441974231531-c6227db76b6e",
    "photo-1465146344425-f00d5f5c8f07", "photo-1523712999610-f77fbcfc3843",
    "photo-1419242902214-272b3f66ee7a", "photo-1502082553048-f009c37129b9",
    "photo-1433086966358-54859d0ed716", "photo-1469474968028-56623f02e42e",
    "photo-1447752875215-b2761acb3c5d", "photo-1475924156734-496f6cac6ec1",
    "photo-1451187580459-43490279c0fa", "photo-1483728642387-6c3bdd6c93e5",
    "photo-1519681393784-d120267933ba", "photo-1506744038136-46273834b3fb",
]
# 每张图对应一个示例出片指数，覆盖各档（与真实照片内容无关，仅用于前端分档展示）
SCORES = [12, 28, 35, 44, 52, 58, 63, 68, 72, 77, 81, 86, 90, 55, 40, 66, 74, 83, 31, 49, 79, 88, 60, 70]

# ---- 程序化回退用色板（真实照片缺失时才用）----
PALETTES = [
    ["#4b5563", "#6b7280", "#9ca3af", "#d1d5db"],
    ["#4a6fa5", "#6b9bc4", "#9fc0dd", "#e0eaf2"],
    ["#7c6bb0", "#a68fc9", "#d7a8c4", "#f5d9e0"],
    ["#c9663f", "#e8964e", "#f5c26b", "#ffe0a3"],
    ["#a83c32", "#d9663a", "#f2913f", "#ffc94d"],
]


def hexrgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def cover_resize(img, size):
    """等比缩放后居中裁剪到目标尺寸（fit=cover），保持真实照片比例不变形。"""
    tw, th = size
    iw, ih = img.size
    scale = max(tw / iw, th / ih)
    nw, nh = int(iw * scale + 0.5), int(ih * scale + 0.5)
    img = img.resize((nw, nh), Image.LANCZOS)
    left = (nw - tw) // 2
    top = (nh - th) // 2
    return img.crop((left, top, left + tw, top + th))


def draw_sky_fallback(seed, score):
    """离线兜底：程序化渐变天空（仅在真实照片缺失时调用）。"""
    rnd = random.Random(seed * 7919 + 13)
    colors = PALETTES[min(4, max(0, score // 20))]
    img = Image.new("RGB", MAIN_SIZE)
    px = img.load()
    stops = [0.0, 0.45, 0.78, 1.0]
    for y in range(MAIN_SIZE[1]):
        t = y / (MAIN_SIZE[1] - 1)
        seg = next((i for i in range(3) if stops[i] <= t <= stops[i + 1]), 2)
        local = (t - stops[seg]) / (stops[seg + 1] - stops[seg]) if stops[seg + 1] > stops[seg] else 0
        c = lerp(hexrgb(colors[seg]), hexrgb(colors[seg + 1]), local)
        for x in range(MAIN_SIZE[0]):
            px[x, y] = c
    return img


def load_real_photos():
    """返回 [(photo_id, path), ...]，只取确实存在的照片。"""
    out = []
    for pid in PHOTO_IDS:
        p = RAW_DIR / f"{pid}.jpg"
        if p.exists() and p.stat().st_size > 20000:
            out.append((pid, p))
    return out


def generate():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    photos = load_real_photos()
    use_real = len(photos) >= COUNT
    if not use_real:
        print(f"警告：真实照片仅 {len(photos)}/{COUNT} 张，回退到程序化渐变图。")
        print("      如需真实照片，请先运行：python scripts/download-photos.py")

    manifest = []
    total_main = total_thumb = 0
    for i in range(COUNT):
        seed = i + 1
        score = SCORES[i]

        if use_real:
            pid, path = photos[i]
            with Image.open(path) as raw:
                img = cover_resize(raw.convert("RGB"), MAIN_SIZE)
            source = "Unsplash 真实摄影作品"
            # 用可直接访问的原始图 URL 溯源（photo id 无法可靠拼出照片页 slug）
            source_url = f"https://images.unsplash.com/{pid}"
            license_name = "Unsplash License (https://unsplash.com/license)"
            author = "Unsplash 摄影师（见 credits.md）"
            photo_id = pid
        else:
            img = draw_sky_fallback(seed, score)
            source = "程序化生成（PIL 渐变天空，离线兜底）"
            source_url = ""
            license_name = "本项目自生成，无第三方版权"
            author = "Sky Log 项目"
            photo_id = ""

        main_name = f"sky-{seed:02d}.webp"
        thumb_name = f"sky-{seed:02d}.thumb.webp"
        main_path = OUT_DIR / main_name
        thumb_path = OUT_DIR / thumb_name

        # 主图：质量从 82 起，超 120KB 则递减
        q = 82
        while True:
            img.save(main_path, "WEBP", quality=q, method=6)
            size = main_path.stat().st_size
            if size <= 120 * 1024 or q <= 55:
                break
            q -= 4
        total_main += size

        thumb = img.resize(THUMB_SIZE, Image.LANCZOS)
        thumb.save(thumb_path, "WEBP", quality=75, method=6)
        total_thumb += thumb_path.stat().st_size

        manifest.append({
            "id": f"sky-{seed:02d}",
            "main": main_name,
            "thumb": thumb_name,
            "width": MAIN_SIZE[0],
            "height": MAIN_SIZE[1],
            "score": score,
            "source": source,
            "sourceUrl": source_url,
            "photoId": photo_id,
            "author": author,
            "license": license_name,
        })

    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    mode = "真实照片" if use_real else "程序化兜底"
    print(f"生成 {COUNT} 张（{mode}）：主图合计 {total_main/1024:.1f}KB，"
          f"缩略图合计 {total_thumb/1024:.1f}KB，"
          f"总计 {(total_main+total_thumb)/1024/1024:.2f}MB")
    print(f"manifest -> {MANIFEST}")


def check():
    files = list(OUT_DIR.glob("sky-*.webp"))
    mains = [f for f in files if ".thumb." not in f.name]
    thumbs = [f for f in files if ".thumb." in f.name]
    total = sum(f.stat().st_size for f in files)
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8")) if MANIFEST.exists() else []
    bad = []
    for f in mains:
        with Image.open(f) as im:
            if max(im.size) > 1280:
                bad.append(f"{f.name} 尺寸超限 {im.size}")
    real = sum(1 for m in manifest if "Unsplash" in m.get("source", ""))
    avg = total / len(files) if files else 0
    print(f"主图 {len(mains)} 张，缩略 {len(thumbs)} 张，manifest {len(manifest)} 条，"
          f"总计 {total/1024/1024:.2f}MB，平均 {avg/1024:.0f}KB/张，真实来源 {real}/{len(manifest)}")
    if len(mains) != COUNT or len(thumbs) != COUNT or len(manifest) != COUNT:
        bad.append("数量不等于 24")
    if total > 3 * 1024 * 1024:
        bad.append("总体积超过 3MB")
    if bad:
        print("校验失败：", "; ".join(bad))
        sys.exit(1)
    print("校验通过")


if __name__ == "__main__":
    if "--check" in sys.argv:
        check()
    else:
        generate()
