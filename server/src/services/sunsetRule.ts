import type { ForecastRequest, SseDone } from '../types.js'

/**
 * 规则引擎占位（可运行）。
 * T09 将替换为六因子模型（云量/高云/湿度/能见度/太阳高度角/历史成功率）。
 * 当前版本：对 factors 各维度做 0~1 归一化后加权，保证无 Key 时也能产出完整分数。
 */
const WEIGHTS: Readonly<Record<string, number>> = {
  cloud: 0.45,
  precipitation: 0.25,
  wind: 0.15,
  visibility: 0.15,
}

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n))
}

/** 单个因子归一化到 0~1（越大越有利于晚霞） */
function normalizeFactor(key: string, raw: number, all: Readonly<Record<string, number>>): number {
  // 兼容两种输入：0~1 直接分，或百分数/物理量
  const value = raw > 1 ? raw / 100 : raw
  switch (key) {
    case 'cloud':
      // 云量适中最好（30%~70%），过少或过满都扣分
      return clamp01(1 - Math.abs(value - 0.5) * 2)
    case 'precipitation':
      return clamp01(1 - value)
    case 'wind':
      return clamp01(1 - value / 0.6)
    case 'visibility':
      return clamp01(value >= 0.15 ? 1 : value / 0.15)
    case 'humidity': {
      // 湿度 40%~70% 最佳
      const h = clamp01(value)
      return clamp01(1 - Math.abs(h - 0.55) / 0.45)
    }
    default: {
      // 未知因子：avoid unused param，按通用越大越好处理
      void all
      return clamp01(value)
    }
  }
}

export function evaluateRule(req: ForecastRequest): SseDone {
  const factorScores: Record<string, number> = {}
  let total = 0
  let weightSum = 0

  for (const [key, weight] of Object.entries(WEIGHTS)) {
    const raw = req.factors[key]
    if (typeof raw !== 'number' || !Number.isFinite(raw)) continue
    const score = normalizeFactor(key, raw, req.factors)
    factorScores[key] = Number(score.toFixed(4))
    total += score * weight
    weightSum += weight
  }

  // 若前端传来的因子名与内置权重完全不匹配，退化为所有因子等权
  if (weightSum === 0) {
    const entries = Object.entries(req.factors).filter(
      (entry): entry is [string, number] => typeof entry[1] === 'number' && Number.isFinite(entry[1]),
    )
    for (const [key, raw] of entries) {
      const score = normalizeFactor(key, raw, req.factors)
      factorScores[key] = Number(score.toFixed(4))
      total += score
      weightSum += 1
    }
  }

  const score = weightSum > 0 ? Math.round(clamp01(total / weightSum) * 100) : 60
  return {
    score,
    factors: factorScores,
    usage: { prompt: 0, completion: 0 },
  }
}
