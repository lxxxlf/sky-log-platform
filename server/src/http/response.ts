import type { FastifyRequest } from 'fastify'
import type { ApiResponse } from '../types.js'

/** 成功响应包装：所有业务接口统一经此出口 */
export function ok<T>(request: FastifyRequest, data: T): ApiResponse<T> {
  return {
    code: 0,
    data,
    message: 'ok',
    traceId: String(request.id),
  }
}
