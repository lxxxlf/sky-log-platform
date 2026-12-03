# skylog-server · BFF 服务

天空观测台的后端-for-前端（BFF）。**DeepSeek / 高德 Web 服务 Key 只在本服务进程内从 `process.env` 读取**，前端一律通过 `/api/*` 访问，不接触任何密钥。

## 启动

```bash
cd server
npm install
cp .env.example .env.local   # 按需要填写；不填则 AI 与地图自动降级
npm run dev                  # http://localhost:8787
```

生产：

```bash
npm run build && npm start
```

## 环境变量

见 `.env.example`。要点：

- `DEEPSEEK_API_KEY` 留空 / `AI_ENABLED=false` → 预测接口走规则引擎（`engine: "rule"`），全站可用。
- `AMAP_WEB_KEY` 留空 → `/api/map/geocode` 返回 `503 { fallback: true }`，前端隐藏地点字段。
- `AUTH_SECRET` 生产必须设置；缺省随机生成并告警，重启后旧 Cookie 失效。
- `ALLOWED_ORIGINS` 用逗号分隔具体域名，禁止 `*` 与 credentials 并用。

## 接口

| 方法 | 路径 | 鉴权 | 说明 |
|---|---|---|---|
| GET | `/api/health` | 公开 | 健康检查 |
| GET | `/api/config/public` | 公开 | 脱敏配置，**不含任何 Key** |
| POST | `/api/auth/login` | 公开 | 内存用户表登录，HttpOnly Cookie |
| POST | `/api/ai/sunset-forecast` | 登录 | SSE 流式预测，5s 超时降级规则引擎 |
| GET | `/api/map/geocode?lat&lng` | 登录 | 高德逆地理编码代理 |

统一响应：`{ code: 0, data: T, message: "ok", traceId: string }`。

## 与前端的接入边界（T01 重要说明）

为不破坏现有 18 个页面，本地 Vite 代理采用**精确路径分流**：

| 路径 | 转发目标 |
|---|---|
| `/api/health`、`/api/config/public`、`/api/ai/sunset-forecast`、`/api/map/geocode` | BFF (8787) |
| 其余 `/api/*`（含 `/api/auth/login`） | 原 Spring Boot (8080) |

因此 `frontend/src/api/bff/` 下的新客户端**目前只接了上述 4 条路径**；登录仍走原有页面与 Spring Boot，BFF 的 `/api/auth/login` 供后续任务（T06/T09）接入时使用。这条边界是刻意的：劫持登录会改变现有演示账号体系（`demo/demo123` vs BFF 的 `demo/demo1234`），违反"不改动现有页面业务逻辑"的约束。

## 已知限制

- 用户表是内存常量，`// TODO: 替换为数据库用户表`。为不破坏现有 18 个页面与演示账号体系（`demo/demo123`），T02 未改动鉴权链路；演示数据落库在 Spring Boot 侧的 H2 文件库完成。
- 规则引擎为可运行占位，更完整的六因子模型留给后续任务。
- BFF 自身无数据库：健康检查 `db: "degraded"` 是预期值（数据在主后端 H2 中）。
- T02 数据脚本见 `scripts/`，产物在 `seed/weather-2025.json` 与 `backend/src/main/resources/seed/demo-records.json`，运行 `npm run seed:weather` / `seed:records` / `seed:images` 可再生成。
