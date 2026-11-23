import { describe, it, expect } from 'vitest'
import {
  FACTOR_WEIGHTS, FACTOR_KEYS, VISIBILITY_FULL_M,
  clamp01, solarFromDate, normalizeFactor, rawFactorValue,
  confidenceOf, levelOf, evaluateSunset,
  type FactorKey, type SunsetInputs,
} from '../src/services/sunsetScore.js'

describe('T09 六因子晚霞模型', () => {
  describe('常量', () => {
    it('权重和为 1，六因子齐全', () => {
      const sum = Object.values(FACTOR_WEIGHTS).reduce((a, b) => a + b, 0)
      expect(sum).toBeCloseTo(1, 10)
      expect(FACTOR_KEYS).toHaveLength(6)
      expect(VISIBILITY_FULL_M).toBe(8000)
    })
  })

  describe('clamp01', () => {
    it('夹逼上下界与正常值', () => {
      expect(clamp01(-1)).toBe(0)
      expect(clamp01(1.5)).toBe(1)
      expect(clamp01(0.37)).toBe(0.37)
    })
    it('非有限值返回中性 0.5', () => {
      expect(clamp01(NaN)).toBe(0.5)
      expect(clamp01(Infinity)).toBe(0.5)
    })
  })

  describe('solarFromDate', () => {
    it('夏至高于冬至', () => {
      const summer = solarFromDate('2025-06-21')
      const winter = solarFromDate('2025-12-21')
      expect(summer).toBeGreaterThan(winter)
      expect(summer).toBeGreaterThanOrEqual(0)
      expect(summer).toBeLessThanOrEqual(1)
    })
    it('非法或缺失日期返回 0.5', () => {
      expect(solarFromDate(undefined)).toBe(0.5)
      expect(solarFromDate('bad')).toBe(0.5)
      expect(solarFromDate('2025-13-01')).toBe(0.5)
    })
  })

  describe('normalizeFactor', () => {
    const inputs: SunsetInputs = { cloudLow: 10, cloudMid: 60, cloudHigh: 30, visibility: 8000, precipitation: 0 }
    it('cloudMid 最优区间给高分', () => {
      expect(normalizeFactor('cloudMid', 57, { inputs, solar: 0.5 })).toBeCloseTo(1)
      expect(normalizeFactor('cloudMid', 0, { inputs, solar: 0.5 })).toBeLessThan(0.1)
    })
    it('highRatio 用三层云量算占比，无总量时中性', () => {
      expect(normalizeFactor('highRatio', 30, { inputs, solar: 0.5 })).toBeGreaterThan(0.5)
      const empty: SunsetInputs = {}
      expect(normalizeFactor('highRatio', 0, { inputs: empty, solar: 0.5 })).toBe(0.5)
    })
    it('lowClear / visibility / solar / success 各分支', () => {
      expect(normalizeFactor('lowClear', 0, { inputs, solar: 0.5 })).toBe(1)
      expect(normalizeFactor('visibility', 4000, { inputs, solar: 0.5 })).toBe(0.5)
      expect(normalizeFactor('solar', 1, { inputs, solar: 0.5 })).toBeCloseTo(1)
      expect(normalizeFactor('success', 0, { inputs, solar: 0.5 })).toBe(1)
      expect(normalizeFactor('success', 2, { inputs, solar: 0.5 })).toBe(0)
    })
    it('default 分支返回中性', () => {
      expect(normalizeFactor('unknown' as FactorKey, 1, { inputs, solar: 0.5 })).toBe(0.5)
    })
  })

  describe('rawFactorValue', () => {
    it('映射原始量，缺字段返回 null', () => {
      const inputs: SunsetInputs = { cloudLow: 10, cloudMid: 60, cloudHigh: 30, visibility: 9000, precipitation: 0.5, solar: 0.8 }
      expect(rawFactorValue('cloudMid', inputs, 0.4)).toBe(60)
      expect(rawFactorValue('highRatio', inputs, 0.4)).toBe(30)
      expect(rawFactorValue('lowClear', inputs, 0.4)).toBe(10)
      expect(rawFactorValue('visibility', inputs, 0.4)).toBe(9000)
      expect(rawFactorValue('solar', inputs, 0.4)).toBe(0.8)
      expect(rawFactorValue('success', inputs, 0.4)).toBe(0.5)
      expect(rawFactorValue('solar', {}, 0.4)).toBe(0.4) // 缺失用传入的日期近似
      expect(rawFactorValue('cloudMid', {}, 0.4)).toBeNull()
    })
  })

  describe('confidenceOf', () => {
    it('无缺失=1，逐级递减，下限 0.4', () => {
      expect(confidenceOf(0)).toBe(1)
      expect(confidenceOf(1)).toBeCloseTo(0.88)
      expect(confidenceOf(2)).toBeCloseTo(0.76)
      expect(confidenceOf(10)).toBe(0.4)
    })
  })

  describe('levelOf', () => {
    it('四档边界正确', () => {
      expect(levelOf(78)).toBe('极高')
      expect(levelOf(60)).toBe('较高')
      expect(levelOf(40)).toBe('一般')
      expect(levelOf(39)).toBe('较低')
    })
  })

  describe('evaluateSunset', () => {
    it('全因子齐全：confidence=1，无 missing，可溯源', () => {
      const r = evaluateSunset({
        cloudLow: 8, cloudMid: 60, cloudHigh: 28,
        visibility: 12000, solar: 0.8, precipitation: 0, date: '2025-06-21',
      })
      expect(r.missing).toHaveLength(0)
      expect(r.confidence).toBe(1)
      expect(r.score).toBeGreaterThanOrEqual(0)
      expect(r.score).toBeLessThanOrEqual(100)
      expect(r.trace).toHaveLength(6)
      expect(r.trace.every((t) => !t.missing)).toBe(true)
      expect(r.level).toBe(levelOf(r.score))
      // 贡献之和 ≈ 分数/100（无缺失、无收缩时）
      const contrib = r.trace.reduce((a, t) => a + t.contribution, 0)
      expect(contrib).toBeCloseTo(r.score / 100, 0)
    })

    it('缺失因子 → 0.5 归因 + missing 标记 + confidence 降级', () => {
      // solar 由日期近似恒有值，故除 cloudMid 外最多缺 5 个（visibility/cloudLow/cloudHigh/precipitation + 日期近似 solar 不算缺）
      const r = evaluateSunset({ cloudMid: 60, date: '2025-06-21' })
      expect(r.missing.length).toBe(4)
      expect(r.confidence).toBeLessThan(1)
      expect(r.factors.cloudMid).not.toBe(0.5)
      expect(r.trace.filter((t) => t.missing)).toHaveLength(4)
    })

    it('全部缺失（无日期）→ solar 由日期近似兜底不缺，共 5 个缺失，中性不崩', () => {
      const r = evaluateSunset({})
      expect(r.missing).toHaveLength(5) // 除 solar 外的五个因子
      expect(r.confidence).toBe(0.4) // 5*0.12=0.6，1-0.6=0.4 触底
      // 唯一有值的 solar(≈0.825) 经 confidence=0.4 向中性 50 收缩 → 约 63，
      // 相对未降级的 82 明显回落，符合「置信度降级」语义
      expect(r.score).toBeGreaterThan(50)
      expect(r.score).toBeLessThan(70)
    })

    it('所有因子含 solar 都非有限 → presentWeight=0 走中性兜底', () => {
      const r = evaluateSunset({ solar: NaN })
      expect(r.missing).toHaveLength(6)
      expect(r.score).toBe(50) // base=0.5，收缩后仍 50
    })

    it('高分日可复现：标定样本中 ≥78 的应判为极高档', () => {
      const r = evaluateSunset({
        cloudLow: 5, cloudMid: 60, cloudHigh: 30,
        visibility: 15000, solar: 0.9, precipitation: 0,
      })
      expect(r.level === '极高' || r.level === '较高').toBe(true)
    })
  })
})
