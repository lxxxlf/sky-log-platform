# 部署指南

本项目分三部分部署，全部使用免费额度：

| 部分 | 平台 | 说明 |
|---|---|---|
| 前端 | GitHub Pages | GitHub Actions 自动构建部署 |
| 后端 | Render 免费版 | Docker 镜像自动部署 |
| 数据库 | H2 文件库（容器内） | 演示用免安装；切换 MySQL/PostgreSQL 见下文「数据库说明」 |

---

## 一、推送代码到 GitHub

```bash
cd D:/Dev/sky-log-platform
git init
git add .
git commit -m "feat: 天空状态记录与可视化平台初始版本"
git branch -M main
git remote add origin https://github.com/<你的用户名>/sky-log-platform.git
git push -u origin main
```

> 提交前确认 `.env.local`、`uploads/`、`*.db` 已被 `.gitignore` 排除，**真实 Key 绝不能进仓库**。

---

## 二、后端部署到 Render

### 方式 A：Blueprint（推荐，一键）

1. Render 控制台 → New → Blueprint
2. 选择本仓库，`render.yaml` 会被自动识别
3. Render 会提示填写 `DEEPSEEK_API_KEY`（可留空，留空则 AI 降级为规则引擎）；
   `SK_JWT_SECRET` 已配置为自动生成，无需手动填写

### 方式 B：手动

1. New → Web Service → 连接仓库
2. Runtime 选 **Docker**
3. Dockerfile 路径 `./backend/Dockerfile`，Context `./backend`
4. 环境变量：

   | 变量 | 必填 | 说明 |
   |---|---|---|
   | `DEEPSEEK_API_KEY` | 否 | 留空则 AI 走规则引擎 |
   | `SKY_DEMO` | 否 | 演示数据开关，线上建议 `true` |
   | `SK_JWT_SECRET` | 建议 | JWT 签名密钥，不填则用代码默认值（生产必须改） |
   | `JAVA_TOOL_OPTIONS` | 否 | 建议 `-Xmx512m`，免费版内存小 |

5. 部署成功后拿到地址：`https://sky-log-backend.onrender.com`

> ⚠️ Render 免费版休眠机制：闲置约 15 分钟会休眠，首次请求需等待 30~60 秒冷启动。答辩演示前建议先访问一次「热身」。

### 数据库说明

Render 免费版**不提供** MySQL。方案二选一：

- **Neon**（推荐）：PostgreSQL 免费额度，`schema.sql` 需做少量语法替换（`AUTO_INCREMENT` → `SERIAL`）
- **本地/自建 MySQL**：课程演示阶段可用 Render 上的持久化磁盘，或直接保留 H2 文件库

> 答辩建议：演示阶段用 H2 文件库，README 中说明「生产环境切换 PostgreSQL/MySQL 只需改 `application.yml`」，避免现场换库翻车。

---

## 三、前端部署到 GitHub Pages

### 1. 开启 Pages

仓库 Settings → Pages → Source 选 **GitHub Actions**

### 2. 配置仓库变量

Settings → Secrets and variables → Actions：

**Variables（明文）**

| 名称 | 值 |
|---|---|
| `VITE_API_BASE` | `https://sky-log-backend.onrender.com` |

**Secrets（加密）**

| 名称 | 值 |
|---|---|
| `VITE_AMAP_KEY` | 高德 Web 端 JS Key |
| `VITE_AMAP_SECURITY_CODE` | 高德 securityJsCode |

### 3. 触发部署

```bash
git push origin main
```

Actions 页面可看进度，成功后地址为 `https://<用户名>.github.io/sky-log-platform/`。

### 4. 高德 Key 白名单

在 JS Key 的「安全设置 → 域名白名单」中加入：

```
localhost
<用户名>.github.io
```

### 5. CORS

后端 `WebConfig` 已配置全开放 CORS。若需收紧，改为只允许 Pages 域名。

---

## 四、Key 申请清单

| Key | 平台 | 链接 | 备注 |
|---|---|---|---|
| 高德 JS API Key | 高德开放平台 | https://console.amap.com/dev/key/app | 应用类型选「Web端(JS API)」 |
| securityJsCode | 同上 | 同页面「安全」页签 | 2.0 版本必填 |
| DeepSeek API Key | DeepSeek 平台 | https://platform.deepseek.com/api_keys | 需充值（最低约 1 元），或暂留空用规则引擎 |

> 气象数据用 **Open-Meteo**，完全免费且无需 Key，无需申请。
> GitHub Token **不需要**：后端由 Render 直接用仓库里的 Dockerfile 构建，不推镜像仓库。

---

## 五、Docker 手动构建（可选）

```bash
cd backend
docker build -t sky-log-backend:latest .
docker run -d -p 8080:8080 --name sky-log-backend \
  -e SKY_DEMO=true \
  -v $(pwd)/uploads:/app/uploads \
  sky-log-backend:latest
```

健康检查：

```bash
curl "http://127.0.0.1:8080/api/weather/sunset-score?cloudLow=10&cloudMid=40&cloudHigh=30&precipitation=0&windSpeed=8&visibility=20000"
```