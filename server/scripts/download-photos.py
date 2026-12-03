#!/usr/bin/env python3
"""T02 · 下载真实天空照片（Unsplash 免费许可）到 seed/photos-raw/

用途：替换原先程序化绘制的渐变天空图。下载的是 Unsplash 上真实摄影作品，
许可为 Unsplash License（可免费商用、无需署名，本项目仍如实署名）。

用法：
  python scripts/download-photos.py            # 下载缺失的照片
  python scripts/download-photos.py --verify   # 校验已下载照片

注意：本脚本只下载，不生成 WebP；生成由 optimize-demo.py 完成。
      photos-raw/ 属中间素材，已在 .gitignore 中排除，不进仓库。
"""
import sys
import time
import urllib.request
from pathlib import Path

RAW = Path(__file__).resolve().parent.parent / "seed" / "photos-raw"

# 24 张真实天空/云/日出日落照片的 Unsplash photo id。
# 来源：images.unsplash.com，Unsplash License（https://unsplash.com/license）
PHOTO_IDS = [
    "photo-1534088568595-a066f410bcda",  # 日落云层
    "photo-1504608524841-42fe6f032b4b",  # 蓝天白云
    "photo-1490750967868-88aa4486c946",  # 花海天空
    "photo-1500534623283-312aade485b7",  # 黄昏原野
    "photo-1470252649378-9c29740c9fa8",  # 日出
    "photo-1470071459604-3b5ec3a7fe05",  # 雾中山谷
    "photo-1507525428034-b723cf961d3e",  # 海滩天空
    "photo-1518837695005-2083093ee35b",  # 海面日落
    "photo-1533105079780-92b9be482077",  # 晚霞
    "photo-1500534314209-a25ddb2bd429",  # 沙漠天空
    "photo-1472214103451-9374bd1c798e",  # 草原蓝天
    "photo-1441974231531-c6227db76b6e",  # 森林天空
    "photo-1465146344425-f00d5f5c8f07",  # 云彩
    "photo-1523712999610-f77fbcfc3843",  # 夜空
    "photo-1419242902214-272b3f66ee7a",  # 银河
    "photo-1502082553048-f009c37129b9",  # 树与天空
    "photo-1433086966358-54859d0ed716",  # 瀑布天空
    "photo-1469474968028-56623f02e42e",  # 山间晨光
    "photo-1447752875215-b2761acb3c5d",  # 林间天空
    "photo-1475924156734-496f6cac6ec1",  # 海岸
    "photo-1451187580459-43490279c0fa",  # 地球夜景
    "photo-1483728642387-6c3bdd6c93e5",  # 城市天空
    "photo-1519681393784-d120267933ba",  # 雪山星空
    "photo-1506744038136-46273834b3fb",  # 湖光山色
]

UA = "Mozilla/5.0 (compatible; SkyLogDemo/1.0; educational project)"


def url_for(photo_id, width=1600):
    return f"https://images.unsplash.com/{photo_id}?w={width}&q=85&fit=crop&auto=format"


def download():
    RAW.mkdir(parents=True, exist_ok=True)
    ok, skipped, failed = 0, 0, []
    for i, pid in enumerate(PHOTO_IDS, 1):
        dest = RAW / f"{pid}.jpg"
        if dest.exists() and dest.stat().st_size > 20000:
            skipped += 1
            continue
        for attempt in range(3):
            try:
                req = urllib.request.Request(url_for(pid), headers={"User-Agent": UA})
                with urllib.request.urlopen(req, timeout=45) as resp:
                    data = resp.read()
                if len(data) < 20000:
                    raise ValueError(f"过小 {len(data)}B")
                dest.write_bytes(data)
                ok += 1
                print(f"[{i:02d}/24] OK   {pid}  {len(data)//1024}KB")
                break
            except Exception as e:
                if attempt == 2:
                    failed.append((pid, str(e)))
                    print(f"[{i:02d}/24] FAIL {pid}  {e}")
                else:
                    time.sleep(1.5)
    print(f"\n下载完成：新增 {ok}，已存在跳过 {skipped}，失败 {len(failed)}")
    if failed:
        for pid, err in failed:
            print(f"  - {pid}: {err}")
        sys.exit(2)


def verify():
    from PIL import Image
    files = sorted(RAW.glob("*.jpg"))
    bad = []
    for f in files:
        try:
            with Image.open(f) as im:
                im.verify()
            if f.stat().st_size < 20000:
                bad.append(f"{f.name} 过小")
        except Exception as e:
            bad.append(f"{f.name} 损坏: {e}")
    print(f"校验 {len(files)} 张原始照片：{'全部有效' if not bad else '; '.join(bad)}")
    if len(files) < 24:
        print(f"警告：只有 {len(files)}/24 张，请先下载")
        sys.exit(1)
    if bad:
        sys.exit(1)


if __name__ == "__main__":
    if "--verify" in sys.argv:
        verify()
    else:
        download()
