/**
 * T07/T12 · 压缩质量预算纯函数（可单测）
 *
 * 自适应降质：给定初始质量与体积预算，生成待尝试的质量阶梯。
 */

/** 主图/缩略图体积门禁 */
export const MAIN_BUDGET_BYTES = 600 * 1024
export const THUMB_BUDGET_BYTES = 40 * 1024

/** 生成质量阶梯：从初始质量逐级降 0.08，最低 0.5 */
export function qualityLadder(initial: number): number[] {
  const steps = [initial, initial - 0.08, initial - 0.16, initial - 0.24, 0.5]
  return steps.map((q) => Math.max(0.5, Math.min(1, Math.round(q * 100) / 100)))
}

/** 在质量阶梯中选择第一个满足预算的质量；都不满足返回最低档 */
export function pickQuality(estimate: (q: number) => number, initial: number, budget: number): { quality: number; size: number; ok: boolean } {
  for (const q of qualityLadder(initial)) {
    const size = estimate(q)
    if (size <= budget) return { quality: q, size, ok: true }
  }
  const lowest = qualityLadder(initial).at(-1)!
  return { quality: lowest, size: estimate(lowest), ok: false }
}
