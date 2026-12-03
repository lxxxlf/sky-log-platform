# 部署指南（T03）

本项目③个进程 + ①个文件数据库，全部使用免费额度：

| 部分 | 平台 | 端口 | 说明 |
|---|---|---|---|
| 前端 | GitHub Pages | — | Actions 自动构建部署，静态资源 |
| 主后端 | Render 免费版 | 8080 | Spring Boot：业务、数据库、上传、统计 |
| BFF | Render 免费版 | 8787 | Node/Fastify：**唯一持有第三方 Key 的进程** |
| 数据库 | H2 文件库（容器内） | — | 演示免安装；生产可切 MySQL/PostgreSQL |

> 密钥只存在于平台环境变量面板（Render Dashboard / GitHub Secrets），**不写进任何配置文件、不进仓库**。
> `render.yaml` 里带 `sync: false` 的项必须在 Render 面板手动填；带 `generateValue: true` 的由 Render 自动生成。

---

## 部署拓扑与代理分流

```
浏览器
  │  /api/health、/api/config/public、/api/ai/sunset-forecast、/api/map/geocode
  ├──────────────────────────────► BFF (Render, 8787) ──► DeepSeek / 高德 Web 服务
  │  /api/auth/login、/api/records、/api/analysis、/uploads/…
  └──────────────────────────────► 主后端 (Render, 8080) ──► H2 / Open-Meteo
```

前端通过构建期环境变量 `VITE_API_BASE` 指向主后端域名；BFF 的 4 条路径需要在前端请求层单独指向 BFF（本地由 Vite 精确代理处理，见 `frontend/vite.config.js`）。

**为什么不放同一个域名**：GitHub Pages 是纯静态托管，无法做服务端 rewrite。跨域时 BFF 的 `ALLOWED_ORIGINS` 必须包含 Pages 域名，Cookie 需 `SameSite=Lax` + `Secure`（HTTPS 下）。若想彻底省掉跨域问题，可按仓库根目录的 `vercel.json` 把前端迁到 Vercel，用 rewrite 让 `/api` 与页面同域——这是施工单推荐的形态，作为可选升级路径保留。

---

## 一、推送代码到 GitHub

```bash
cd D:/Dev/sky-log-platform
git init
git add .
git commit -m "chore(deploy): 配置前后端生产部署与演示数据"
git branch -M main
git remote add origin https://github.com/<你的用户名>/sky-log-platform.git
git push -u origin main
```

> 提交前确认 `.env.local`、`uploads/`、`*.db`、`server/.env` 已被 `.gitignore` 排除。**真实 Key 绝不能进仓库**。

---

## 二、后端部署到 Render（Blueprint 一键）

1. Render 控制台 → New → Blueprint → 选择本仓库
2. Render 自动识别 `render.yaml`，会创建两个 Web Service：
   - `sky-log-backend`（Spring Boot，主业务）
   - `sky-log-bff`（Node BFF，Key 入口）
3. 在面板填写 `sync: false` 的变量（见下表），`generateValue` 的无需填

### 环境变量归属清单

**主后端 `sky-log-backend`**

| 变量 | 必填 | 来源 | 说明 |
|---|---|---|---|
| `SK_JWT_SECRET` | 自动 | `generateValue` | JWT 签名密钥 |
| `DEEPSEEK_API_KEY` | 否 | 面板手填 | 主后端 AI 降级用；留空走规则引擎 |
| `SKY_DEMO` | 否 | `render.yaml` | `true` = 库空时灌入 300 条真实气象演示记录 |
| `JAVA_TOOL_OPTIONS` | 否 | `render.yaml` | 建议 `-Xmx512m` |
| `WEATHER_API_BASE` | 否 | `render.yaml` | Open-Meteo 归档地址 |

**BFF `sky-log-bff`**

| 变量 | 必填 | 来源 | 说明 |
|---|---|---|---|
| `ALLOWED_ORIGINS` | **是** | 面板手填 | GitHub Pages 域名，如 `https://<用户名>.github.io`，逗号分隔，**不要写 `*`** |
| `AUTH_SECRET` | 自动 | `generateValue` | Cookie 签名密钥 |
| `DEEPSEEK_API_KEY` | 否 | 面板手填 | 留空 / `AI_ENABLED=false` 时预测走规则引擎 |
| `AMAP_WEB_KEY` | 否 | 面板手填 | 高德 Web 服务 Key；留空则 `/api/map/geocode` 返回 503 fallback |
| `AI_ENABLED` | 否 | `render.yaml` | `true/false`，成本保险丝 |
| `AI_DAILY_BUDGET` | 否 | `render.yaml` | 每日 AI 调用上限 |

> ⚠️ Render 免费版闲置约 15 分钟会休眠，首次请求需等 30~60 秒冷启动。答辩演示前先访问一次两个服务的 `/api/health`「热身」。

---

## 三、前端部署到 GitHub Pages

### 1. 开启 Pages

仓库 Settings → Pages → Source 选 **GitHub Actions**

### 2. 配置仓库变量

Settings → Secrets and variables → Actions：

**Variables（明文）**

| 名称 | 值 |
|---|---|
| `VITE_API_BASE` | 主后端地址，如 `https://sky-log-backend.onrender.com` |

**Secrets（加密）**

| 名称 | 值 |
|---|---|
| `VITE_AMAP_KEY` | 高德 Web 端 JS Key |
| `VITE_AMAP_SECURITY_CODE` | 高德 securityJsCode |

> 高德 JS Key 允许出现在前端（官方设计如此），靠**域名白名单**保护；高德 **Web 服务** Key 与 DeepSeek Key 只能在 Render 面板，绝不进前端。

### 3. 触发部署

```bash
git push origin main
```

Actions 成功后地址为 `https://<用户名>.github.io/sky-log-platform/`。

### 4. 高德 Key 白名单

在 JS Key 的「安全设置 → 域名白名单」加入：

```
localhost
<用户名>.github.io
```

不配会返回 `INVALID_USER_DOMAIN`，地图空白。

---

## 四、上线烟测（Smoke Test）

部署完成后逐项验证。把 `<BACKEND>` / `<BFF>` / `<PAGES>` 换成你的实际域名。

```bash
# 1. 主后端健康（应返回业务 JSON，HTTP 200）
curl -s "<BACKEND>/api/weather/sunset-score?cloudLow=10&cloudMid=40&cloudHigh=30&precipitation=0&windSpeed=8&visibility=20000"

# 2. BFF 健康（应含 ai 字段；没配 Key 时 ai 为 "degraded" 属预期）
curl -s "<BFF>/api/health"

# 3. 脱敏配置（绝不能出现任何 Key 明文）
curl -s "<BFF>/api/config/public"

# 4. 未登录访问 AI 接口（应 401）
curl -s -o /dev/null -w "%{http_code}\n" -X POST "<BFF>/api/ai/sunset-forecast"

# 5. 地图无 Key 降级（应 503 + fallback:true）
curl -s "<BFF>/api/map/geocode?lat=39.9&lng=116.4"
```

浏览器侧：

- [ ] 手机 4G 打开首页，图表与天空封面（24 张 WebP）都加载
- [ ] 登录后刷新仍保持登录态，控制台无 CORS 报错、无混合内容警告
- [ ] 预测接口 Network 面板返回 `text/event-stream` 且分段到达（SSE 未被网关缓冲）
- [ ] Application → Cookies 中 `token` 为 HttpOnly + Secure
- [ ] Lighthouse 移动端 Performance ≥ 85

> SSE 若一次性返回（被缓冲）：确认 BFF 响应头带 `X-Accel-Buffering: no`（已在 SSE 路由设置），Vercel/Render 无需额外配置。

---

## 五、数据库说明

Render 免费版**不提供**持久 MySQL。方案：

- **演示**：保留 H2 文件库 + `SKY_DEMO=true`，重启自动从 `seed/demo-records.json` 灌入真实气象数据。这是默认且推荐用于答辩的方案。
- **生产**：换 **Neon**（PostgreSQL 免费额度），`schema.sql` 需做语法替换（`AUTO_INCREMENT` → `SERIAL`），连接串用 `?pgbouncer=true&connection_limit=1` 限制连接数。

本地重置演示数据：

```bash
cd server
npm run seed:reset      # 删除 H2 文件，下次启动重新灌入
```

---

## 六、Key 申请清单

| Key | 平台 | 链接 | 备注 |
|---|---|---|---|
| 高德 JS API Key | 高德开放平台 | https://console.amap.com/dev/key/app | 应用类型选「Web端(JS API)」 |
| securityJsCode | 同上 | 「安全」页签 | 2.0 版本必填 |
| 高德 Web 服务 Key | 同上 | 同应用下再加一个 Key | 仅 BFF 逆地理编码用 |
| DeepSeek API Key | DeepSeek | https://platform.deepseek.com/api_keys | 需充值；或留空用规则引擎 |

> 气象数据用 **Open-Meteo**，免费无需 Key。GitHub Token 不需要：Render 直接用仓库里的 Dockerfile 构建。

---

## 七、Docker 手动构建（可选）

```bash
# 主后端
cd backend
docker build -t sky-log-backend:latest .
docker run -d -p 8080:8080 -e SKY_DEMO=true -v $(pwd)/uploads:/app/uploads sky-log-backend:latest

# BFF
cd ../server
docker build -t sky-log-bff:latest .
docker run -d -p 8787:8787 -e NODE_ENV=production -e ALLOWED_ORIGINS=http://localhost:5173 sky-log-bff:latest
```
