/**
 * T06/T12 · 游标编解码纯函数（与 Java RecordService 同格式）
 *
 * 格式：base64url( "yyyy-MM-ddTHH:mm:ss.SSSSSS|id" )
 * 解码失败返回 null（后端同样安全回退首页）。
 */

export interface CursorPayload {
  createdAt: string  // ISO LocalDateTime 字符串（微秒精度）
  id: number
}

/** 编码游标；非法输入返回 null */
export function encodeCursor(payload: CursorPayload): string | null {
  if (!payload || !payload.createdAt || !Number.isFinite(payload.id) || payload.id <= 0) return null
  const raw = `${payload.createdAt}|${payload.id}`
  const bytes = new TextEncoder().encode(raw)
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64url')
  // 浏览器环境兜底
  let bin = ''
  bytes.forEach((b) => { bin += String.fromCharCode(b) })
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** 解码游标；非法输入返回 null（安全回退首页） */
export function decodeCursor(token: string | null | undefined): CursorPayload | null {
  if (!token || typeof token !== 'string') return null
  try {
    let raw: string
    if (typeof Buffer !== 'undefined') {
      raw = Buffer.from(token, 'base64url').toString('utf8')
    } else {
      const b64 = token.replace(/-/g, '+').replace(/_/g, '/')
      const bin = atob(b64)
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
      raw = new TextDecoder().decode(bytes)
    }
    const idx = raw.lastIndexOf('|')
    if (idx <= 0) return null
    const createdAt = raw.slice(0, idx)
    const id = Number(raw.slice(idx + 1))
    if (!Number.isFinite(id) || id <= 0 || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(createdAt)) return null
    return { createdAt, id }
  } catch {
    return null
  }
}

/** 行值比较判定：a 是否严格位于游标之后（用于前端去重辅助） */
export function isAfterCursor(createdAt: string, id: number, cursor: CursorPayload | null): boolean {
  if (!cursor) return true
  if (createdAt < cursor.createdAt) return true
  if (createdAt > cursor.createdAt) return false
  return id < cursor.id
}
