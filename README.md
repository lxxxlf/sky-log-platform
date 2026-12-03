# 天空观测台 Sky Log

> 面向摄影与天文爱好者的天空影像记录平台——记录每一次抬头，预测下一场晚霞。把拍下来的天空，和那一刻的天气数据绑在一起。

**课程设计项目 · Vue 3 + Spring Boot + Node BFF 全栈**

[功能](#功能) · [技术栈](#技术栈) · [系统架构](#系统架构) · [晚霞出片指数](#晚霞出片指数项目核心算法) · [本地运行](#本地运行) · [线上部署](#线上部署) · [演示物料](#演示物料) · [数据来源](#数据来源)

> 在线地址、演示账号由部署者在 [docs/DEPLOY.md](docs/DEPLOY.md) 配置后填入；本地默认演示账号 `admin / admin123`、`demo / demo123`。

---

## 功能

- **天空相册**：上传即解析 EXIF（零依赖手写解析器），自动回填拍摄时间、机型与气象快照；多条件筛选 + 卡片瀑布流
- **打卡热力图**：GitHub 风格贡献图，一眼看出观测习惯
- **数据分析**：云量趋势、阴晴占比、月度热力矩阵、相关性分析（Pearson）、最佳拍摄日，全部由 SQL 聚合真实气象字段
- **晚霞预测**：7 天预报逐日计算出片概率；六因子规则引擎可溯源，AI 只负责把因子翻译成人话
- **双引擎 AI 助手**：DeepSeek 大模型 + 本地规则引擎，5 秒超时自动降级，断网或 Key 失效也能用
- **年度报告**：年度统计 + 故事化卡片 + 标签云 + 可下载分享卡片
- **三维定位**：浏览器自动定位 / 高德地图点选 / 城市名搜索
- **天空广场**：公开流（最新 / 最热 / 指数）+ 点赞
- **知识库**：8 篇原创云与摄影科普
- **密钥收口**：DeepSeek / 高德 Web 服务 Key 只在 Node BFF 进程内，前端产物无密钥

---

## 技术栈

| 层 | 选型 | 为什么 |
|---|---|---|
| 前端 | Vue 3 + Vite 5 | 组合式 API 上手快，冷启动秒级；不用 Webpack 是因为改一行代码无需等待打包 |
| UI | Element Plus 2.8 | 后台类页面组件齐全，省去自研表单/表格；图标按需注册控制体积 |
| 图表 | ECharts 5 | 热力矩阵、回归线开箱即用；按需引入只注册用到的图表类型 |
| 状态/路由 | Pinia + Vue Router 4 | 官方组合，hash 路由适配 GitHub Pages 子路径 |
| 主后端 | Spring Boot 3.3.5 + Java 17 | 课程指定范围，Controller→Service→Mapper 分层清晰，便于讲清业务逻辑 |
| ORM | MyBatis-Plus 3.5.9 | 分页与动态 SQL 成熟；SQL 可视化便于答辩展示聚合逻辑 |
| BFF | Node 20 + Fastify 5 + TypeScript strict | 把第三方 Key 收口到服务端单一进程，前端零密钥；SSE 流式原生支持 |
| 数据库 | H2 文件库（默认）/ MySQL | H2 免安装，clone 即跑；`application.yml` 注释里备好 MySQL 切换项 |
| 鉴权 | JWT（HS256）+ BCrypt / HMAC Cookie | 主后端 JWT；BFF 用 HttpOnly Cookie，双链路互不干扰 |
| 部署 | GitHub Pages + Render | 全免费额度； Pages 托管静态，Render 跑两个容器（主后端 + BFF） |

外部服务：**Open-Meteo**（历史气象 + 预报，无需 Key）、**DeepSeek**（可选，AI 增强）、**高德地图 JS API 2.0**（可选，地图标点）。

---

## 系统架构

```mermaid
flowchart TB
  B[浏览器 Vue3 SPA] -->|/api/health,/config/public,/ai/*,/map/geocode| F[Node BFF Fastify:8787]
  B -->|/api/auth,/records,/analysis,/uploads| S[Spring Boot:8080]
  F -->|Key 仅进程内| D[DeepSeek]
  F -->|Web 服务 Key| A[高德逆地理]
  S --> DB[(H2 文件库)]
  S --> O[Open-Meteo 无需 Key]
  S --> U[(/uploads 图片)]
```

**数据流（上传一张晚霞）**

1. 前端解析 EXIF 取拍摄时间与器材（读不到则手填）→ 选位置 → POST multipart
2. 后端按拍摄时刻 + 经纬度调 Open-Meteo 归档接口，取最接近那一小时的气象
3. 规则引擎按云结构 45% + 降水 25% + 风速 15% + 能见度 15% 算 0~100 出片指数
4. 气象字段独立写入列，连同指数入库，前端立即可见图表

**BFF 的密钥边界**：前端产物 grep `sk-`、`AMAP_WEB_KEY`、`api.deepseek.com` 均无结果。详见 [server/README.md](server/README.md)。

---

## 晚霞出片指数（项目核心算法）

纯后端规则引擎，离线可用、结果可复现（实现见 `backend/src/main/java/cn/skylog/util/SunsetScoreCalculator.java`）。

| 维度 | 权重 | 计分逻辑 |
|---|---|---|
| 云结构 | 45% | 中云 +0.28、高云 +0.17、低云 −0.18（低云太厚挡霞光） |
| 降水量 | 25% | 无雨满分，降水越多分越低 |
| 风速 | 15% | 0~15 km/h 理想，过大云层散乱 |
| 能见度 | 15% | 20 km 以上满分 |

**评级**：≥80 极佳 / ≥60 良好 / ≥40 一般 / <40 较差。

实测样例：

| 云低/中/高 | 降水 | 风速 | 能见度 | 得分 | 评级 |
|---|---|---|---|---|---|
| 5 / 55 / 45 | 0 | 6 | 24 km | 86 | 极佳 |
| 10 / 40 / 30 | 0 | 8 | 20 km | 74 | 良好 |
| 90 / 5 / 0 | 8 | 35 | 3 km | 2 | 较差 |

---

## 本地运行

> IDEA 用户：项目内置 `.run/` 运行配置，导入后右上角直接有「后端 Spring Boot」和「前端 Vite Dev」。详见 [docs/IDEA 导入与运行指南.md](docs/IDEA%20导入与运行指南.md)。不想开 IDEA 就双击根目录 `start.bat`。

### 环境要求

- JDK 17+（后端）、Maven 3.9+（或 IDEA 自带）
- Node.js 20+（前端与 BFF）

### 1. 启动主后端

```bash
cd backend
mvn spring-boot:run
```

- 接口：<http://127.0.0.1:8080>
- 接口文档：<http://127.0.0.1:8080/doc.html>
- 首次启动会自动建表并灌入 **300 条真实气象演示记录**（来自 `seed/demo-records.json`）、10 个拍摄点、8 篇文章
- 关闭演示数据：`mvn spring-boot:run -Dspring-boot.run.jvmArguments="-Dsky.demo=false"`
- 重置演示数据：`cd server && npm run seed:reset` 后重启后端

### 2. 启动 BFF（可选，用于 AI 与地图增强）

```bash
cd server
npm install
cp .env.example .env.local   # 按需填 Key；留空则 AI/地图自动降级
npm run dev                  # http://127.0.0.1:8787
```

### 3. 启动前端

```bash
cd frontend
npm install
npm run dev
```

访问 <http://127.0.0.1:5173>。默认 Mock 模式，无需后端即可浏览；接真实后端把 `.env.local` 的 `VITE_USE_MOCK` 改成 `false`。Vite 已配代理：`/api` 与 `/uploads` 转 8080，4 条 BFF 路径精确转 8787。

### 演示数据怎么来的（T02）

- `server/seed/weather-2025.json`：Open-Meteo 北京 2025-01 ~ 2026-11 共 684 天真实历史气象
- `server/scripts/seed.mjs`：确定性生成 300 条记录，**气象字段全部查表、零随机**，可反查
- `frontend/public/demo/*.webp`：24 张程序化天空封面（非实拍，见 [docs/credits.md](docs/credits.md)）

---

## 线上部署

完整步骤见 **[docs/DEPLOY.md](docs/DEPLOY.md)**。三段式：

| 部分 | 平台 | 说明 |
|---|---|---|
| 前端 | GitHub Pages | 推 `main` 后 Actions 自动构建部署 |
| 主后端 + BFF | Render 免费版 | `render.yaml` Blueprint 一键创建两个服务 |
| 数据库 | H2 文件库 | 演示免安装；生产可切 PostgreSQL/MySQL |

> Render 免费版有 15 分钟休眠，答辩演示前先访问 `/api/health` 热身。

---

## 演示物料

以下三张为**由真实演示数据渲染的概览图**（非浏览器截图），用于快速了解数据规模与分布：

| 数据概览 | 出片指数分布 | 年度报告 |
|---|---|---|
| ![数据概览](docs/screenshots/home.png) | ![出片指数](docs/screenshots/forecast.png) | ![年度报告](docs/screenshots/report.png) |

真实界面截图与 GIF 需按 [docs/演示物料清单.md](docs/演示物料清单.md) 在部署后截取，不要用上图冒充实拍界面。

| 物料 | 路径 | 说明 |
|---|---|---|
| 首页 / 预测 / 年度报告截图 | `docs/screenshots/` | 部署后用浏览器截取，见 [docs/演示物料清单.md](docs/演示物料清单.md) |
| 上传 / 预测 / 报告 GIF | `docs/gifs/` | 清单里给出录制脚本与规格 |
| 90 秒演示脚本 | [docs/演示物料清单.md](docs/演示物料清单.md) | 逐时间段话术 |
| 架构图 | 本文 [系统架构](#系统架构) Mermaid | 可直接渲染 |
| 素材来源 | [docs/credits.md](docs/credits.md) | 24 张图与气象数据出处 |

---

## 数据来源

- 气象：[Open-Meteo](https://open-meteo.com/)（CC BY 4.0，无需 Key）
- AI：[DeepSeek](https://www.deepseek.com/)（可选）
- 地图：[高德开放平台](https://www.amap.com/)（可选）
- 演示封面：本项目程序化生成，非实拍照片

---

## 项目结构

```
sky-log-platform/
├── frontend/                  # Vue 3 前端
│   ├── src/api/               # 统一 API 出口 + Mock + BFF 客户端（密钥零接触）
│   ├── src/views/             # 18 个页面
│   ├── src/utils/             # EXIF 解析 / ECharts 按需 / 天空封面 / 图标注册
│   ├── public/demo/           # 24 张 WebP 天空封面 + manifest.json（T02）
│   └── vite.config.js         # 开发代理（BFF 4 路径 + 主后端通配）
├── backend/                   # Spring Boot 主后端
│   ├── src/main/java/cn/skylog/
│   │   ├── controller/ service/ mapper/ entity/
│   │   ├── util/              # 出片指数规则引擎、EXIF 兜底
│   │   └── init/DataSeeder.java  # 读 seed/demo-records.json 灌真实气象数据
│   └── src/main/resources/
│       ├── db/schema.sql      # 11 张表
│       └── seed/demo-records.json  # 300 条确定性演示记录（T02）
├── server/                    # Node BFF（T01）
│   ├── src/routes/ services/ plugins/
│   ├── scripts/               # T02 数据生成脚本（fetch-weather / seed / optimize-demo / seed-reset）
│   ├── seed/weather-2025.json # 684 天真实气象
│   └── Dockerfile             # 独立部署
├── docs/                      # 部署 / IDEA / 演示物料 / 素材来源 / 实验报告
├── vercel.json                # 可选：同域代理方案
├── render.yaml                # Render Blueprint（主后端 + BFF）
├── start.bat / stop.bat       # 一键启停
└── .run/                      # IDEA 运行配置
```

---

## 常见问题

**Q：`npm run dev` 报 `SAFE_DELETE_BULK_REJECTED`？** 不要加 `--force`，Vite 清理依赖缓存会被安全策略拦截。删 `frontend/node_modules/.vite` 这一个目录即可。

**Q：端口 8080 被占用？** `mvn spring-boot:run -Dspring-boot.run.jvmArguments="-Dserver.port=8081"`，同时改 `frontend/.env.local` 的 `VITE_PROXY_TARGET`。

**Q：图表是空的？** 检查 `VITE_USE_MOCK`，或确认后端 `data/` 已有演示数据（首次启动自动生成）。

**Q：上传照片气象绑定失败？** Open-Meteo 有频率限制，间隔几秒重试即可；拍摄距今超过 5 天走归档接口。

**Q：换 MySQL 后 SQL 报错？** `value/count/year/month/date` 在部分库是保留字，项目统一用了 `num/statYear/statMonth/statDate/statBucket` 别名。

---

## 项目说明

课程设计作品，仅用于学习演示，不用于商业用途。上传图片版权归上传者所有。详见 [docs/credits.md](docs/credits.md)。
