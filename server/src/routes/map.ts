import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { config } from '../config.js'
import { AppError, Errors } from '../http/errors.js'
import { ok } from '../http/response.js'
import { requireAuth } from '../plugins/auth.js'
import { reverseGeocode } from '../services/amap.js'
import type { GeocodeFallback } from '../types.js'

const GeocodeQuery = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
})

export async function mapRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    '/api/map/geocode',
    { preHandler: requireAuth },
    async (request, reply) => {
      const parsed = GeocodeQuery.safeParse(request.query)
      if (!parsed.success) throw Errors.badRequest('经纬度参数错误')

      // 无 Key 时直接短路返回，不走 AppError 统一处理（否则 data 会被置 null，
      // 前端拿不到 fallback 标志）。施工单要求：503 + { fallback: true }。
      if (!config.mapAvailable) {
        const body: GeocodeFallback = { fallback: true }
        return void reply.code(503).send({
          code: 503,
          data: body,
          message: '地图服务未配置',
          traceId: String(request.id),
        })
      }

      try {
        const data = await reverseGeocode(parsed.data.lat, parsed.data.lng)
        return ok(request, data)
      } catch (err) {
        if (err instanceof AppError && err.code === 'MAP_UNAVAILABLE') {
          const body: GeocodeFallback = { fallback: true }
          return void reply.code(503).send({
            code: 503,
            data: body,
            message: '地图服务未配置',
            traceId: String(request.id),
          })
        }
        throw err
      }
    },
  )
}
