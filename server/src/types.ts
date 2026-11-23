/**
 * 全服务共享类型。硬约束：禁止 any，所有外部输入用 unknown + 收窄。
 */

/** 统一响应信封（成功） */
export interface ApiResponse<T> {
  code: 0
  data: T
  message: 'ok'
  traceId: string
}

/** 统一响应信封（失败） */
export interface ApiErrorResponse {
  code: number | string
  data: null
  message: string
  traceId: string
}

export type Role = 'admin' | 'user'

/** 会话用户：JWT payload 解出的最小形状 */
export interface SessionUser {
  sub: string
  role: Role
  exp: number
}

/** 内存用户表条目 */
export interface MemoryUser {
  email: string
  password: string
  nickname: string
  role: Role
}

/** 健康检查返回 */
export interface HealthVO {
  ok: boolean
  db: 'degraded' | 'up'
  ai: 'configured' | 'missing'
  version: string
}

/** 脱敏公开配置：硬要求返回体不含 key / secret / sk- 字样 */
export interface PublicConfigVO {
  aiEnabled: boolean
  aiConfigured: boolean
  /** 地图 Web 服务是否配置（布尔状态，不含任何 Key 字样） */
  mapConfigured: boolean
  model: string
  sunsetThreshold: number
  dailyUploadLimit: number
}

/** 晚霞预测请求 */
export interface ForecastRequest {
  date: string
  lat: number
  lng: number
  factors: Readonly<Record<string, number>>
}

/** 智能助手问答请求；context 允许前端传字符串或轻量对象 */
export interface ChatRequest {
  question: string
  context?: string | Readonly<Record<string, unknown>>
}

/** 智能助手问答结果：engine 标识真实引擎，fallback 标识是否降级 */
export interface ChatResult {
  answer: string
  engine: 'deepseek' | 'rule'
  fallback: boolean
}

/** SSE 事件 data 负载 */
export interface SseMeta {
  engine: 'ai' | 'rule'
  model?: string
  traceId: string
  reason?: 'timeout' | 'unconfigured' | 'error'
}
export interface SseDelta {
  text: string
}
export interface SseUsage {
  prompt: number
  completion: number
}
export interface SseDone {
  score: number
  factors: Readonly<Record<string, number>>
  usage: SseUsage
  /** T09 新增（可选，不破坏现有前端）：置信度 0-1 */
  confidence?: number
  /** T09 新增（可选）：缺失因子键 */
  missing?: ReadonlyArray<string>
  /** T09 新增（可选）：等级 */
  level?: string
}

/** 逆地理编码返回（成功） */
export interface GeocodeVO {
  province: string
  city: string
  district: string
  formattedAddress: string
}

/** 逆地理编码返回（无 Key 降级） */
export interface GeocodeFallback {
  fallback: true
}
