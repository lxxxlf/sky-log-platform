import type { ForecastRequest, SseDone } from '../types.js'
import { evaluateSunset, type SunsetInputs } from './sunsetScore.js'

/**
 * 规则引擎：把前端传来的 factors 映射到 T09 六因子模型并产出可溯源评分。
 *
 * 六因子键兼容多种别名（云量百分数 / 0-1 / 物理量），缺失由 sunsetScore 按 0.5 归因。
 * AI 降级（无 Key / 超时）走这里，保证无第三方依赖也能产出完整分数与溯源明细。
 */
function pickNumber(factors: Readonly<Record<string, number>>, ...keys: string[]): number | undefined {
  for (const k of keys) {
    const v = factors[k]
    if (typeof v === 'number' && Number.isFinite(v)) return v
  }
  return undefined
}

/** 兼容 0-1 与百分数两种输入：>1 视为百分数 */
function toPercent(v: number | undefined): number | undefined {
  if (v === undefined) return undefined
  return v > 1 ? v : v * 100
}

function toInputs(req: ForecastRequest): SunsetInputs {
  const f = req.factors
  return {
    cloudMid: toPercent(pickNumber(f, 'cloudMid', 'cloud_mid', 'cloud')),
    cloudHigh: toPercent(pickNumber(f, 'cloudHigh', 'cloud_high', 'highCloud', 'high')),
    cloudLow: toPercent(pickNumber(f, 'cloudLow', 'cloud_low', 'lowCloud', 'low')),
    visibility: pickNumber(f, 'visibility', 'vis'),
    // precipitation：百分数/物理量（mm），sunsetScore 内按 1-pr*0.6 归一
    precipitation: pickNumber(f, 'precipitation', 'precip', 'rain'),
    solar: pickNumber(f, 'solar', 'solarElevation'),
    date: req.date,
  }
}

export function evaluateRule(req: ForecastRequest): SseDone {
  const result = evaluateSunset(toInputs(req))
  // factors 输出保持 0-1 归一化分（与旧版一致，前端展示百分比条用的就是 0-1×100）
  const factors: Record<string, number> = { ...result.factors }
  return {
    score: result.score,
    factors,
    usage: { prompt: 0, completion: 0 },
    confidence: result.confidence,
    missing: result.missing,
    level: result.level,
  }
}
