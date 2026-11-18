import type { FastifyInstance } from 'fastify'
import { config } from '../config.js'
import { ok } from '../http/response.js'
import type { HealthVO } from '../types.js'

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/health', async (request) => {
    const data: HealthVO = {
      ok: true,
      // T01 不接数据库，固定为 degraded（预期值，非故障）
      db: 'degraded',
      ai: config.aiAvailable ? 'configured' : 'missing',
      version: '0.1.0',
    }
    return ok(request, data)
  })
}
