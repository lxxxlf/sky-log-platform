import { describe, it, expect } from 'vitest'
import {
  qualityLadder, pickQuality, MAIN_BUDGET_BYTES, THUMB_BUDGET_BYTES,
} from '../../frontend/src/utils/compressBudget'

describe('压缩预算自适应（T07/T12）', () => {
  it('预算常量符合门禁', () => {
    expect(MAIN_BUDGET_BYTES).toBe(600 * 1024)
    expect(THUMB_BUDGET_BYTES).toBe(40 * 1024)
  })

  it('质量阶梯从 0.82 递减且最低 0.5', () => {
    const ladder = qualityLadder(0.82)
    expect(ladder).toEqual([0.82, 0.74, 0.66, 0.58, 0.5])
    for (let i = 1; i < ladder.length; i++) expect(ladder[i]).toBeLessThan(ladder[i - 1])
  })

  it('阶梯不低于 0.5 且不高于 1', () => {
    expect(Math.min(...qualityLadder(0.5))).toBeGreaterThanOrEqual(0.5)
    expect(Math.max(...qualityLadder(0.95))).toBeLessThanOrEqual(1)
  })

  it('首档即满足预算 → 直接选首档', () => {
    const r = pickQuality((q) => 100000 + (0.82 - q) * 1000, 0.82, 600 * 1024)
    expect(r.quality).toBe(0.82)
    expect(r.ok).toBe(true)
  })

  it('超预算 → 选第一个达标档', () => {
    const sizes: Record<number, number> = { 0.82: 782000, 0.74: 690000, 0.66: 556000, 0.58: 500000, 0.5: 450000 }
    const r = pickQuality((q) => sizes[q], 0.82, 600 * 1024)
    expect(r.quality).toBe(0.66)
    expect(r.ok).toBe(true)
    expect(r.size).toBe(556000)
  })

  it('全部超预算 → 返回最低档且 ok=false', () => {
    const r = pickQuality(() => 900000, 0.82, 600 * 1024)
    expect(r.quality).toBe(0.5)
    expect(r.ok).toBe(false)
  })
})
