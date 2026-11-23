/**
 * T09 · 六因子晚霞出片指数模型（唯一真源 / TypeScript）
 *
 * 六因子：中云量 / 高云层次 / 低云通透 / 能见度 / 太阳高度角季节 / 无降水成功率。
 * 数据来自 Open-Meteo 真实分层云量的日落窗口（16:00-19:00）聚合，非推导、非随机。
 *
 * 标定（scripts/calibrate2.mjs，300 条真实样本）：
 *   权重 = { cloudMid:.32, highRatio:.14, lowClear:.10, visibility:.10, solar:.10, success:.24 }
 *   能见度阈值 visFull=8000m（晚霞看云底，破除「云多→能见度低」的负相关）
 *   分布：极高(≥78)=11 / 较高=82 / 一般=196 / 较低=11，四档齐全。
 *
 * 硬约束：
 *   - 缺失因子 → 归因 0.5，并在 missing 数组标记（不静默跳过）
 *   - 缺失因子越多，confidence 越低（降级提示），分数向 0.5 收缩
 *   - 纯函数、无副作用，便于 100% 单测覆盖
 */

export const FACTOR_WEIGHTS = {
  cloudMid: 0.32,
  highRatio: 0.14,
  lowClear: 0.10,
  visibility: 0.10,
  solar: 0.10,
  success: 0.24,
} as const

export type FactorKey = keyof typeof FACTOR_WEIGHTS
export const FACTOR_KEYS = Object.keys(FACTOR_WEIGHTS) as FactorKey[]
export const VISIBILITY_FULL_M = 8000

export interface SunsetInputs {
  /** 日落窗口中云量 %（0-100） */
  cloudMid?: number
  /** 日落窗口高云量 %（0-100） */
  cloudHigh?: number
  /** 日落窗口低云量 %（0-100） */
  cloudLow?: number
  /** 能见度（米） */
  visibility?: number
  /** 能见度满分阈值（米），默认 8000 */
  visibilityFull?: number
  /** 日落太阳高度角季节因子 0-1（夏 1 冬 0），由日期算得 */
  solar?: number
  /** 日落窗口降水量 mm */
  precipitation?: number
  /** 观测日期 YYYY-MM-DD，用于缺省 solar 的确定性近似 */
  date?: string
}

export interface SunsetResult {
  /** 0-100 总分 */
  score: number
  /** 各因子归一化得分 0-1 */
  factors: Readonly<Record<FactorKey, number>>
  /** 缺失（用 0.5 兜底）的因子键 */
  missing: FactorKey[]
  /** 置信度 0-1：无缺失=1，缺失越多越低 */
  confidence: number
  /** 可溯源：每个因子的原始值、归一化值、权重、贡献 */
  trace: ReadonlyArray<{ key: FactorKey; raw: number | null; value: number; weight: number; contribution: number; missing: boolean }>
  /** 等级 */
  level: '极高' | '较高' | '一般' | '较低'
}

export function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0.5
  return Math.max(0, Math.min(1, n))
}

/** 太阳高度角季节近似：由月份确定性计算，夏至≈1、冬至≈0 */
export function solarFromDate(date?: string): number {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return 0.5
  const mm = Number(date.slice(5, 7))
  if (mm < 1 || mm > 12) return 0.5
  const doy = (mm - 1) * 30 + 15
  return (Math.cos((2 * Math.PI * (doy - 172)) / 365) + 1) / 2
}

/** 归一化单个因子到 0-1（越大越利于晚霞） */
export function normalizeFactor(key: FactorKey, raw: number, ctx: { inputs: SunsetInputs; solar: number }): number {
  switch (key) {
    case 'cloudMid':
      return clamp01(1 - Math.abs(raw - 57) / 60)
    case 'highRatio': {
      const { cloudLow = null, cloudMid = null, cloudHigh = null } = ctx.inputs
      const total = (cloudLow ?? 0) + (cloudMid ?? 0) + (cloudHigh ?? 0)
      if (total <= 0) return 0.5
      return clamp01(1 - Math.abs(raw / total - 0.32) / 0.35)
    }
    case 'lowClear':
      return clamp01(1 - raw / 70)
    case 'visibility':
      return clamp01(raw / (ctx.inputs.visibilityFull ?? VISIBILITY_FULL_M))
    case 'solar':
      return 0.65 + clamp01(raw) * 0.35
    case 'success':
      return clamp01(1 - raw * 0.6)
    default:
      return 0.5
  }
}

/** 由输入提取每个因子的原始物理量（缺失返回 null） */
export function rawFactorValue(key: FactorKey, inputs: SunsetInputs, solar: number): number | null {
  switch (key) {
    case 'cloudMid': return typeof inputs.cloudMid === 'number' ? inputs.cloudMid : null
    // highRatio 的原始量是「高云绝对量」，占比在 normalizeFactor 内用三层云量算
    case 'highRatio': return typeof inputs.cloudHigh === 'number' ? inputs.cloudHigh : null
    // lowClear 的原始量是「低云绝对量」
    case 'lowClear': return typeof inputs.cloudLow === 'number' ? inputs.cloudLow : null
    case 'visibility': return typeof inputs.visibility === 'number' ? inputs.visibility : null
    case 'solar': return typeof inputs.solar === 'number' ? inputs.solar : solar
    case 'success': return typeof inputs.precipitation === 'number' ? inputs.precipitation : null
  }
}

/** 置信度：无缺失=1，每缺一个因子降 0.12，最低 0.4 */
export function confidenceOf(missingCount: number): number {
  return Math.max(0.4, 1 - missingCount * 0.12)
}

/** 等级划分 */
export function levelOf(score: number): SunsetResult['level'] {
  if (score >= 78) return '极高'
  if (score >= 60) return '较高'
  if (score >= 40) return '一般'
  return '较低'
}

/**
 * 主评估函数：六因子 → 可溯源评分。
 * 缺失因子按 0.5 归因并标 missing；置信度低时分数向中性 50 收缩（降级但不虚高）。
 */
export function evaluateSunset(inputs: SunsetInputs): SunsetResult {
  const solar = typeof inputs.solar === 'number' ? inputs.solar : solarFromDate(inputs.date)
  const ctx = { inputs, solar }
  const factors: Record<FactorKey, number> = {} as Record<FactorKey, number>
  const missing: FactorKey[] = []
  type TraceItem = { key: FactorKey; raw: number | null; value: number; weight: number; contribution: number; missing: boolean }
  const trace: TraceItem[] = []

  let weightedSum = 0
  let presentWeight = 0
  for (const key of FACTOR_KEYS) {
    const raw = rawFactorValue(key, inputs, solar)
    const isMissing = raw === null || !Number.isFinite(raw)
    const value = isMissing ? 0.5 : normalizeFactor(key, raw as number, ctx)
    factors[key] = Number(value.toFixed(4))
    if (isMissing) missing.push(key)
    else {
      weightedSum += value * FACTOR_WEIGHTS[key]
      presentWeight += FACTOR_WEIGHTS[key]
    }
    trace.push({
      key,
      raw: isMissing ? null : Number((raw as number).toFixed(4)),
      value: Number(value.toFixed(4)),
      weight: FACTOR_WEIGHTS[key],
      contribution: Number(((isMissing ? 0.5 * FACTOR_WEIGHTS[key] : value * FACTOR_WEIGHTS[key])).toFixed(4)),
      missing: isMissing,
    })
  }

  const confidence = confidenceOf(missing.length)
  // 有缺失时用「已观测因子加权均值」重新归一，再按置信度向 50 收缩
  let base = presentWeight > 0 ? weightedSum / presentWeight : 0.5
  const score = Math.round(clamp01(base * confidence + 0.5 * (1 - confidence)) * 100)
  return { score, factors, missing, confidence, trace, level: levelOf(score) }
}
