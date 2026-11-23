import { config as loadDotenv } from 'dotenv'
import { z } from 'zod'

// Key 只从 process.env 读取。dotenv 只负责把 .env.local 注入 process.env，
// 不会硬编码在源码里；无文件时全部字段走默认值，服务照常启动（降级模式）。
loadDotenv({ path: '.env.local' })
loadDotenv()

const Env = z.object({
  PORT: z.coerce.number().int().positive().default(8787),
  DEEPSEEK_API_KEY: z.string().optional(),
  DEEPSEEK_MODEL: z.string().default('deepseek-chat'),
  AMAP_WEB_KEY: z.string().optional(),
  ALLOWED_ORIGINS: z.string().default('http://localhost:5173'),
  AUTH_SECRET: z.string().optional(),
  // BFF 反向代理的上游 Spring Boot；线上只暴露 BFF 一个入口
  SPRING_BASE: z.string().url().default('http://127.0.0.1:8080'),
  // 注意：不能用 z.coerce.boolean()，它会把字符串 "false" 判为 true
  AI_ENABLED: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toLowerCase() === 'true' : v),
    z.boolean().default(true),
  ),
  AI_DAILY_BUDGET: z.coerce.number().int().positive().default(200),
  // 业务参数（非密钥），供 /api/config/public 展示
  SUNSET_THRESHOLD: z.coerce.number().int().min(0).max(100).default(70),
  DAILY_UPLOAD_LIMIT: z.coerce.number().int().positive().default(30),
})

const parsed = Env.parse(process.env)
// 空字符串视为未提供，避免把 "" 当有效 Key
const normalized = {
  ...parsed,
  DEEPSEEK_API_KEY: parsed.DEEPSEEK_API_KEY?.trim() || undefined,
  AMAP_WEB_KEY: parsed.AMAP_WEB_KEY?.trim() || undefined,
  AUTH_SECRET: parsed.AUTH_SECRET?.trim() || undefined,
}

export const config = {
  ...normalized,
  /** AI 是否真正可用：有 Key 且开关打开 */
  aiAvailable: Boolean(normalized.DEEPSEEK_API_KEY) && normalized.AI_ENABLED,
  /** 地图逆地理编码是否可用 */
  mapAvailable: Boolean(normalized.AMAP_WEB_KEY),
  /** 允许的前端来源白名单 */
  allowedOrigins: normalized.ALLOWED_ORIGINS.split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0),
} as const

export type Config = typeof config
