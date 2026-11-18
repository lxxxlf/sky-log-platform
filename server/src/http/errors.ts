import type { FastifyReply, FastifyRequest } from 'fastify'
import type { ApiErrorResponse } from '../types.js'

/** 应用错误：携带稳定的业务码与 HTTP 状态 */
export class AppError extends Error {
  readonly code: number | string
  readonly status: number
  readonly expose: boolean

  constructor(code: number | string, message: string, status = 400, expose = true) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.status = status
    this.expose = expose
  }
}

export const Errors = {
  badRequest: (msg = '参数错误') => new AppError(400, msg, 400),
  unauthorized: () => new AppError(401, '未登录或登录已失效', 401),
  forbidden: () => new AppError(403, '无权限', 403),
  notFound: (msg = '资源不存在') => new AppError(404, msg, 404),
  tooMany: () => new AppError(429, '操作太频繁，请稍后再试', 429),
  aiUnavailable: () => new AppError('AI_UNAVAILABLE', 'AI 服务不可用', 503),
  mapUnavailable: () => new AppError('MAP_UNAVAILABLE', '地图服务未配置', 503),
  internal: () => new AppError(500, '服务内部错误', 500, false),
} as const

function traceOf(request: FastifyRequest): string {
  // request.id 在 app.ts 里被替换为 randomUUID
  return String(request.id)
}

/** 注册统一错误处理器：对外不返回堆栈 */
export function errorHandler(
  error: Error,
  request: FastifyRequest,
  reply: FastifyReply,
): void {
  let appErr: AppError
  if (error instanceof AppError) {
    appErr = error
  } else {
    // rate-limit 插件抛的 429 对象带 statusCode
    const maybe = error as Error & { statusCode?: number }
    if (maybe.statusCode === 429) {
      appErr = Errors.tooMany()
    } else {
      request.log.error({ err: error }, '未处理异常')
      appErr = Errors.internal()
    }
  }

  const body: ApiErrorResponse = {
    code: appErr.code,
    data: null,
    message: appErr.expose ? appErr.message : '服务内部错误',
    traceId: traceOf(request),
  }
  void reply.code(appErr.status).send(body)
}
