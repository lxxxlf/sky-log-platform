# 架构图（Mermaid）

Three diagrams for defense/report use. Mermaid renders natively on GitHub; paste into supporting slides as needed.

## 1. 系统架构

```mermaid
flowchart TB
  subgraph Client[浏览器]
    UI[Vue 3 SPA<br/>18 页面 / ECharts / Element Plus]
  end
  subgraph Render[Render 免费版]
    BFF[Node BFF · Fastify 5 · TS<br/>8787 · 持有第三方 Key]
    BE[Spring Boot 3.3.5<br/>8080 · 业务/统计/上传]
  end
  DB[(H2 文件库<br/>11 张表)]
  UP[(/uploads 图片)]
  OM[Open-Meteo<br/>无需 Key]
  DS[DeepSeek API]
  AM[高德 Web 服务]

  UI -->|health / config / ai / geocode| BFF
  UI -->|auth / records / analysis / uploads| BE
  BFF --> DS
  BFF --> AM
  BE --> DB
  BE --> OM
  BE --> UP
  BFF -.Key 只在此进程内.-> DS
```

## 2. 上传与气象绑定时序

```mermaid
sequenceDiagram
  participant U as 用户
  participant F as 前端
  participant B as Spring Boot
  participant W as Open-Meteo
  participant R as 规则引擎

  U->>F: 选择照片
  F->>F: EXIF 解析拍摄时间/机型
  F->>B: POST /api/records (multipart)
  B->>W: 按时刻+经纬度查归档气象
  W-->>B: 逐小时气象
  B->>B: 取最接近一小时，字段独立成列
  B->>R: calculate(云低/中/高,降水,风,能见度)
  R-->>B: 0~100 出片指数 + 建议
  B->>B: 入库 (sky_record)
  B-->>F: 记录 + 指数
  F-->>U: 图表即时更新
```

## 3. 核心 E-R 关系

```mermaid
erDiagram
  SYS_USER ||--o{ SKY_RECORD : "1:N 拍摄"
  SYS_USER ||--o{ SHOOTING_POINT : "1:N 拍摄点"
  SKY_RECORD }o--o{ SKY_TAG : "N:M 通过 record_tag"
  SYS_USER ||--o{ RECORD_LIKE : "点赞"
  SYS_USER ||--o{ RECORD_FAVORITE : "收藏"
  SYS_USER ||--o{ NOTIFICATION : "通知"
  SYS_USER ||--o{ SYS_LOG : "操作日志"

  SKY_RECORD {
    bigint id PK
    bigint user_id FK
    timestamp shoot_time
    decimal cloud_cover
    decimal cloud_low
    decimal cloud_mid
    decimal cloud_high
    decimal precipitation
    decimal wind_speed
    decimal visibility
    decimal sunset_score
    varchar weather_desc
  }
  SYS_USER {
    bigint id PK
    varchar username UK
    varchar role
  }
  SHOOTING_POINT {
    bigint id PK
    bigint user_id FK
    decimal latitude
    decimal longitude
  }
```

## 4. 密钥边界（安全重点）

```
前端产物  ── grep "sk-" / "AMAP_WEB_KEY" / "api.deepseek.com" ──► 无结果
                    │
                    ▼  只经 /api/*
Node BFF  ── process.env ──► DEEPSEEK_API_KEY / AMAP_WEB_KEY
                    │
                    ▼  出站
DeepSeek / 高德（密钥从不出进程）
```

高德 JS Key 是例外：官方设计允许出现在前端，靠**域名白名单 + securityJsCode** 保护；Web 服务 Key 绝不进前端。
