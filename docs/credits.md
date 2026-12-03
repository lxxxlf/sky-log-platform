# 素材与数据来源（Credits）

> 本文件如实记录演示数据的来源，供答辩与合规检查使用。原则：**不虚构实拍、不盗用版权图**。

## 1. 天空封面图（24 张，真实照片）

| 项 | 说明 |
|---|---|
| 文件 | `frontend/public/demo/sky-01.webp` ~ `sky-24.webp`（主图 1280×800），`sky-NN.thumb.webp`（缩略 400×250） |
| 清单 | `frontend/public/demo/manifest.json`，逐张记录 id / 主图 / 缩略图 / 尺寸 / 示例指数 / 来源 URL / photoId / 作者 / License |
| **图片来源** | **Unsplash 真实摄影作品**（24 张），通过 `images.unsplash.com` 下载，非程序绘制、非本项目实拍 |
| 授权 | [Unsplash License](https://unsplash.com/license)：可免费用于商业与非商业用途，无需署名（本项目仍逐张溯源署名） |
| 下载脚本 | `server/scripts/download-photos.py`（3 次重试、文件存在即跳过、PIL 完整性校验） |
| 处理脚本 | `server/scripts/optimize-demo.py`（真实照片等比居中裁剪 fit=cover → WebP 主图+缩略图；photos-raw 缺失时才回退程序化渐变，并在 manifest 标注） |
| 中间素材 | `server/seed/photos-raw/*.jpg`（原图约 10MB），已在 `.gitignore` 排除，**不进仓库**；仓库仅含压缩后的 WebP（约 2.47MB） |
| 体积 | 24 主图 + 24 缩略图共 **2.47MB**（施工单上限 3MB），平均主图约 94KB |

**答辩口径**：这些是 Unsplash 平台的真实天空/云/日出摄影作品，用于演示封面；**不是本项目成员实拍**。用户自己上传的照片走 `/uploads/**`，与演示封面相互独立。

**逐张溯源**（`sourceUrl` 为可直接访问的原始图地址，manifest 中亦逐条记录）：

| 编号 | photoId | 原始图 URL（`images.unsplash.com/...`） |
|---|---|---|
| 01 | photo-1534088568595-a066f410bcda | https://images.unsplash.com/photo-1534088568595-a066f410bcda |
| 02 | photo-1504608524841-42fe6f032b4b | https://images.unsplash.com/photo-1504608524841-42fe6f032b4b |
| 03 | photo-1490750967868-88aa4486c946 | https://images.unsplash.com/photo-1490750967868-88aa4486c946 |
| 04 | photo-1500534623283-312aade485b7 | https://images.unsplash.com/photo-1500534623283-312aade485b7 |
| 05 | photo-1470252649378-9c29740c9fa8 | https://images.unsplash.com/photo-1470252649378-9c29740c9fa8 |
| 06 | photo-1470071459604-3b5ec3a7fe05 | https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05 |
| 07 | photo-1507525428034-b723cf961d3e | https://images.unsplash.com/photo-1507525428034-b723cf961d3e |
| 08 | photo-1518837695005-2083093ee35b | https://images.unsplash.com/photo-1518837695005-2083093ee35b |
| 09 | photo-1533105079780-92b9be482077 | https://images.unsplash.com/photo-1533105079780-92b9be482077 |
| 10 | photo-1500534314209-a25ddb2bd429 | https://images.unsplash.com/photo-1500534314209-a25ddb2bd429 |
| 11 | photo-1472214103451-9374bd1c798e | https://images.unsplash.com/photo-1472214103451-9374bd1c798e |
| 12 | photo-1441974231531-c6227db76b6e | https://images.unsplash.com/photo-1441974231531-c6227db76b6e |
| 13 | photo-1465146344425-f00d5f5c8f07 | https://images.unsplash.com/photo-1465146344425-f00d5f5c8f07 |
| 14 | photo-1523712999610-f77fbcfc3843 | https://images.unsplash.com/photo-1523712999610-f77fbcfc3843 |
| 15 | photo-1419242902214-272b3f66ee7a | https://images.unsplash.com/photo-1419242902214-272b3f66ee7a |
| 16 | photo-1502082553048-f009c37129b9 | https://images.unsplash.com/photo-1502082553048-f009c37129b9 |
| 17 | photo-1433086966358-54859d0ed716 | https://images.unsplash.com/photo-1433086966358-54859d0ed716 |
| 18 | photo-1469474968028-56623f02e42e | https://images.unsplash.com/photo-1469474968028-56623f02e42e |
| 19 | photo-1447752875215-b2761acb3c5d | https://images.unsplash.com/photo-1447752875215-b2761acb3c5d |
| 20 | photo-1475924156734-496f6cac6ec1 | https://images.unsplash.com/photo-1475924156734-496f6cac6ec1 |
| 21 | photo-1451187580459-43490279c0fa | https://images.unsplash.com/photo-1451187580459-43490279c0fa |
| 22 | photo-1483728642387-6c3bdd6c93e5 | https://images.unsplash.com/photo-1483728642387-6c3bdd6c93e5 |
| 23 | photo-1519681393784-d120267933ba | https://images.unsplash.com/photo-1519681393784-d120267933ba |
| 24 | photo-1506744038136-46273834b3fb | https://images.unsplash.com/photo-1506744038136-46273834b3fb |

**如何换成你自己的照片**：把照片放进 `server/seed/photos-raw/`，按 `PHOTO_IDS` 顺序命名（或改脚本里的 id 列表），重跑 `python scripts/optimize-demo.py` 覆盖 WebP，再把本表来源改成你的署名即可。前端无需改代码。

## 1.1 知识库文章配图对应关系

8 篇文章各配 1 张真实天空照片，**全部复用上表已有的 24 张 Unsplash 图片**，未新增素材、未改动原图。卡片封面与正文顶部共用同一张；加载期间用 `coverStyle()` 生成的渐变占位，图片 `onerror` 时隐藏图片露出渐变。

配图以**卡片标题的真实主题**为准，alt 与图注只描述画面中确实存在的景物；24 张原图中没有丝缕卷云、花椰菜积云或蓝调天空的特写，因此不再使用这类不实的描述。

| 文章 id | 标题 / 主题 | 配图 | 画面依据 | Unsplash photoId |
|---|---|---|---|---|
| 1 | 看懂天空的分层结构 | `sky-01.webp` | 层叠云团与缝隙光，直观展示云层垂直结构 | photo-1534088568595-a066f410bcda |
| 2 | 为什么晚霞是红色的 | `sky-02.webp` | 被夕阳染成橙红与深蓝的积云 | photo-1504608524841-42fe6f032b4b |
| 3 | 拍晚霞的相机设置 | `sky-05.webp` | 夕阳下的草地与树木剪影，高光压制场景 | photo-1470252649378-9c29740c9fa8 |
| 4 | 什么时候值得出门等霞 | `sky-04.webp` | 山脊尽头的落日星芒 | photo-1500534623283-312aade485b7 |
| 5 | 手机能不能拍好晚霞 | `sky-24.webp` | 暮色中的山峰与河谷，手机 HDR 场景 | photo-1506744038136-46273834b3fb |
| 6 | 晚霞后期调色思路 | `sky-10.webp` | 薄雾中的层叠山峦，冷暖与层次参照 | photo-1500534314209-a25ddb2bd429 |
| 7 | 海边、山地与城市 | `sky-20.webp` | 海边暮色与贴近海面的薄云 | photo-1475924156734-496f6cac6ec1 |
| 8 | 在户外如何保护相机 | `sky-17.webp` | 瀑布周围水汽充沛的森林环境 | photo-1433086966358-54859d0ed716 |

## 2. 气象数据（演示底数）

| 项 | 说明 |
|---|---|
| 来源 | [Open-Meteo](https://open-meteo.com/) Archive API，历史天气归档 |
| 许可 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 覆盖范围 | 北京（39.9042°N, 116.4074°E），2025-01-01 ~ 2026-11-15，共 684 天 |
| 原始字段 | `temperature_2m`、`relative_humidity_2m`、`cloud_cover`、`wind_speed_10m`、`precipitation`（逐小时） |
| 聚合文件 | `server/seed/weather-2025.json`，按天求均值/累计 |
| 派生字段 | `visibilityProxy`、`cloudLow`、`cloudMid`、`cloudHigh` 由真实云量与湿度**确定性推导**，在 JSON 中标注 `derived: true`；归档接口本身不提供能见度与分层云量 |
| 抓取脚本 | `server/scripts/fetch-weather.mjs`（3 次重试、文件存在即跳过） |

**可反查性**：每条演示记录都带 `sourceDate` 锚点，指向 `weather-2025.json` 中的同一天。抽查方式：

```bash
node -e "const r=require('./backend/src/main/resources/seed/demo-records.json').records[0];const w=require('./server/seed/weather-2025.json').days.find(d=>d.date===r.sourceDate);console.log(r.cloudCover===w.cloudCoverMean, r.humidity===w.humidityMean)"
# 输出：true true
```

## 3. 演示记录

| 项 | 说明 |
|---|---|
| 文件 | `backend/src/main/resources/seed/demo-records.json`（300 条） |
| 生成脚本 | `server/scripts/seed.mjs`，固定种子 LCG + 气象查表 |
| 随机策略 | **气象字段零随机**；标题/拍摄时段/互动数用固定种子伪随机，重复执行逐字节一致 |
| 出片指数 | 用与后端 `SunsetScoreCalculator` 完全相同的公式重算，可离线复现 |

## 4. 第三方服务（运行期，非打包素材）

| 服务 | 用途 | 是否需 Key | 数据是否随仓库分发 |
|---|---|---|---|
| Open-Meteo | 历史气象 + 7 天预报 | 否 | 归档结果随仓库分发（见上） |
| DeepSeek | AI 文案增强 | 是（服务端环境变量） | 否 |
| 高德地图 JS API | 拍摄点渲染 | 是（前端 JS Key + 域名白名单） | 否 |
