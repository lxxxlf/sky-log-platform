import type { FastifyInstance } from 'fastify'
import { config } from '../config.js'
import { ok } from '../http/response.js'
import type { PublicConfigVO } from '../types.js'

export async function configRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/config/public', async (request) => {
    // 只返回业务参数与"是否配置"布尔值；不含 Key / secret / sk- 字样
    const data: PublicConfigVO = {
      aiEnabled: config.AI_ENABLED,
      aiConfigured: config.aiAvailable,
      mapConfigured: config.mapAvailable,
      model: config.DEEPSEEK_MODEL,
      sunsetThreshold: config.SUNSET_THRESHOLD,
      dailyUploadLimit: config.DAILY_UPLOAD_LIMIT,
    }
    return ok(request, data)
  })
}
