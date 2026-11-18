import cors from '@fastify/cors'
import cookie from '@fastify/cookie'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import type { FastifyInstance } from 'fastify'
import { config } from '../config.js'

export async function securityPlugin(app: FastifyInstance): Promise<void> {
  await app.register(cookie)

  // 白名单 + credentials：禁止 "*"，否则浏览器会拒绝携带 Cookie
  await app.register(cors, {
    origin: config.allowedOrigins,
    credentials: true,
  })

  // CSP 关闭，避免挡住 Vite 开发期的内联脚本；生产由 T03 收紧
  await app.register(helmet, {
    contentSecurityPolicy: false,
  })

  // 全局限流 60/min；AI 路由在自身注册时单独降到 10/min
  await app.register(rateLimit, {
    max: 60,
    timeWindow: '1 minute',
  })
}
