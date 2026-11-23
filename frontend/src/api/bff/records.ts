/**
 * T06 · 相册游标分页 API
 *
 * 注意：游标分页是 Spring Boot 主后端接口（code:200 信封），
 * 必须走 axios 的 api/request.js，不能走 BFF 的 fetch 客户端（code:0 信封）。
 */
import request from '@/api/request'

export interface CursorPage<T> {
  list: T[]
  nextCursor: string | null
  hasMore: boolean
  total: number
}

export interface CursorQuery {
  cursor?: string
  size?: number
  cityName?: string
  weatherDesc?: string
  keyword?: string
  minScore?: number
  maxScore?: number
  startDate?: string
  endDate?: string
}

/**
 * 拉取一页记录（游标分页）。
 * axios 拦截器剥掉 { code, message, data } 信封并补 data 自引用。
 */
export async function fetchRecordsCursor(q: CursorQuery): Promise<CursorPage<any>> {
  const params: Record<string, string | number> = {}
  Object.entries(q).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') params[k] = v as string | number
  })
  const res = await request.get('/records/cursor', { params })
  return res as CursorPage<any>
}
