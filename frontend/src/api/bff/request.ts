/**
 * BFF 唯一网络出口。
 * 所有请求走同源相对路径 /api，由 Vite proxy / 线上网关转发到 8787。
 * 前端不持有任何密钥，也不硬编码后端域名。
 */

export interface ApiResponse<T> {
  code: number | string
  data: T
  message: string
  traceId: string
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly traceId: string,
    readonly data: unknown = null,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

function isApiResponse(value: unknown): value is ApiResponse<unknown> {
  return typeof value === 'object' && value !== null && 'code' in value && 'data' in value
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    credentials: 'include',
    ...init,
  })

  // SSE 等流式接口不走这里；此处只处理 JSON
  const body: unknown = await res.json().catch(() => null)
  if (!isApiResponse(body)) {
    throw new ApiError('服务响应格式错误', res.status, '')
  }

  if (!res.ok || body.code !== 0) {
    if (res.status === 401) {
      // 未登录：跳登录页（避免在登录页自身循环跳转）
      if (!location.pathname.startsWith('/login')) {
        location.href = '/login'
      }
    }
    throw new ApiError(body.message || '请求失败', res.status, body.traceId, body.data)
  }

  return body.data as T
}

export function post<T>(path: string, data?: unknown): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
  })
}

export function get<T>(path: string): Promise<T> {
  return request<T>(path)
}
