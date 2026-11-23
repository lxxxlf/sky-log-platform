import { describe, it, expect } from 'vitest'
import { encodeCursor, decodeCursor, isAfterCursor } from '../src/utils/cursorCodec'

describe('游标编解码（T06/T12）', () => {
  it('编解码往返一致', () => {
    const p = { createdAt: '2026-11-23T16:23:07.219070', id: 291 }
    const token = encodeCursor(p)!
    expect(decodeCursor(token)).toEqual(p)
  })

  it('token 为 base64url 且不含 = 填充', () => {
    const token = encodeCursor({ createdAt: '2026-11-23T16:23:07.219070', id: 1 })!
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/)
  })

  it('非法输入编码返回 null', () => {
    expect(encodeCursor({ createdAt: '', id: 1 })).toBeNull()
    expect(encodeCursor({ createdAt: '2026-01-01T00:00:00', id: 0 })).toBeNull()
    expect(encodeCursor({ createdAt: '2026-01-01T00:00:00', id: NaN })).toBeNull()
  })

  it('非法 token 解码返回 null（安全回退首页）', () => {
    expect(decodeCursor(null)).toBeNull()
    expect(decodeCursor('')).toBeNull()
    expect(decodeCursor('not-a-valid-base64!!')).toBeNull()
    expect(decodeCursor('YWJj')).toBeNull() // "abc" 无分隔符
  })

  it('解码出非法 id / 时间格式返回 null', () => {
    expect(decodeCursor(Buffer.from('garbage|0').toString('base64url'))).toBeNull()
    expect(decodeCursor(Buffer.from('2026-13-40T99:99|12').toString('base64url'))).toBeNull()
  })

  it('isAfterCursor 行值比较：同时间按 id 递减', () => {
    const c = { createdAt: '2026-11-23T16:00:00.000000', id: 100 }
    expect(isAfterCursor('2026-11-23T17:00:00.000000', 1, c)).toBe(false) // 更新的时间，已在游标前
    expect(isAfterCursor('2026-11-23T15:00:00.000000', 999, c)).toBe(true)
    expect(isAfterCursor('2026-11-23T16:00:00.000000', 99, c)).toBe(true)  // 同时间 id 更小
    expect(isAfterCursor('2026-11-23T16:00:00.000000', 101, c)).toBe(false) // 同时间 id 更大
    expect(isAfterCursor('2026-11-23T16:00:00.000000', 100, null)).toBe(true)
  })
})
