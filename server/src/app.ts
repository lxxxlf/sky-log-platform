import { randomUUID } from 'node:crypto'
import Fastify, { type FastifyInstance } from 'fastify'
import { config } from './config.js'
import { errorHandler } from './http/errors.js'
import { authPlugin } from './plugins/auth.js'
import { securityPlugin } from './plugins/security.js'
import { healthRoutes } from './routes/health.js'
import { configRoutes } from './routes/config.js'
import { authRoutes } from './routes/auth.js'
import { aiRoutes } from './routes/ai.js'
import { mapRoutes } from './routes/map.js'
import { proxyPlugin } from './plugins/proxy.js'

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: 'info',
      // 错误日志含堆栈，仅服务端可见；响应体由 errorHandler 脱敏
    },
    // 施工单要求 traceId 用 randomUUID 挂到 request.id
    genReqId: () => randomUUID(),
  })

  // 直接在根作用域注册：若用 app.register(securityPlugin) 嵌套一层，
  // cookie 插件的 setCookie 装饰器会被封装在子作用域，路由里拿不到。
  await securityPlugin(app)
  await authPlugin(app)

  app.setErrorHandler(errorHandler)

  // 健康检查与公开配置：无需鉴权
  await app.register(healthRoutes)
  await app.register(configRoutes)

  // 业务路由：内部各自挂 preHandler
  await app.register(authRoutes)
  await app.register(aiRoutes)
  await app.register(mapRoutes)

  // 兜底反向代理必须最后注册：BFF 自有静态路由优先，其余 /api/* 与 /uploads/* 转发 Spring
  await proxyPlugin(app)

  app.log.info(
    {
      ai: config.aiAvailable ? 'configured' : 'missing',
      map: config.mapAvailable ? 'configured' : 'missing',
      origins: config.allowedOrigins,
    },
    'BFF 初始化完成',
  )

  return app
}
