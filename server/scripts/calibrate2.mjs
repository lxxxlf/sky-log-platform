#!/usr/bin/env node
/** T09 标定探索 v2：修正因子物理负相关，扫描出满足门禁的权重。只读。 */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
const __dirname = dirname(fileURLToPath(import.meta.url))
const raw = JSON.parse(await readFile(resolve(__dirname, '../seed/weather-2025.json'), 'utf8'))

// 与 seed.mjs 一致的 300 条选日计划
const byMonth = new Map()
for (const d of raw.days) {
  const ym = d.date.slice(0, 7)
  if (!byMonth.has(ym)) byMonth.set(ym, [])
  byMonth.get(ym).push(d)
}
const plan = []
for (const [ym, list] of [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const per = Number(ym.slice(0, 4)) === 2025 ? 8 : 18
  for (let i = 0; i < per && i < list.length; i++) plan.push(list[i])
}
let pad = 0
while (plan.length < 300) plan.push(raw.days[raw.days.length - 1 - pad++])
const sample = plan.slice(-300)
const clamp01 = (n) => Math.max(0, Math.min(1, n))

/**
 * 六因子（晚霞物理修正版）
 * 关键修正：晚霞染色看云底，能见度与云量负相关，故能见度用宽松阈值（8km 即满），
 * 避免与中云因子互相抵消。低云（遮挡）作为独立负向因子纳入"云结构"。
 */
function factors(d, visFull) {
  const cl = d.sunsetCloudLow, cm = d.sunsetCloudMid, ch = d.sunsetCloudHigh
  const hum = d.sunsetHumidity, vis = d.visibilityProxy, pr = d.sunsetPrecipitation
  const mm = Number(d.date.slice(5, 7))
  const solar = (Math.cos((2 * Math.PI * ((mm - 1) * 30 + 15 - 172)) / 365) + 1) / 2
  return {
    // 1 中云量：45~70% 最佳，染色介质
    cloudMid: clamp01(1 - Math.abs(cm - 57) / 60),
    // 2 高云层次：占比 25~45% 好
    highRatio: clamp01(1 - Math.abs(ch / (cl + cm + ch || 1) - 0.32) / 0.35),
    // 3 低云遮挡：低云越少越好（独立负向，避免与中云混淆）
    lowClear: clamp01(1 - cl / 70),
    // 4 能见度：晚霞看云底，8km 即满（宽松阈值，破除负相关）
    visibility: clamp01(vis / visFull),
    // 5 太阳高度角季节：暖季略优，但不过度惩罚冬季
    solar: 0.65 + solar * 0.35,
    // 6 无降水（历史成功率代理）
    success: clamp01(1 - pr * 0.6),
  }
}

function dist(scores) {
  return {
    min: Math.min(...scores), max: Math.max(...scores),
    avg: +(scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1),
    extreme: scores.filter((s) => s >= 78).length,
    high: scores.filter((s) => s >= 60 && s < 78).length,
    mid: scores.filter((s) => s >= 40 && s < 60).length,
    low: scores.filter((s) => s < 40).length,
  }
}

// 扫描：visFull ∈ {8000,10000,12000}，cloudMid 权重 ∈ {0.24..0.36}，低云权重 ∈ {0.10..0.20}
let best = null
for (const visFull of [8000, 10000, 12000]) {
  for (const wcm of [0.24, 0.28, 0.32, 0.36]) {
    for (const wlow of [0.10, 0.14, 0.18]) {
      for (const wvis of [0.10, 0.14]) {
        const W = {
          cloudMid: wcm, highRatio: 0.14, lowClear: wlow,
          visibility: wvis, solar: 0.10,
          success: 1 - wcm - 0.14 - wlow - wvis - 0.10,
        }
        if (W.success < 0.05) continue
        const scores = sample.map((d) => {
          const f = factors(d, visFull)
          let s = 0
          for (const [k, w] of Object.entries(W)) s += f[k] * w
          return Math.round(clamp01(s) * 100)
        })
        const dd = dist(scores)
        const ok = dd.extreme >= 8 && dd.extreme <= 15 && dd.high > 0 && dd.mid > 0 && dd.low > 0
        if (ok) {
          const rank = Math.abs(dd.extreme - 11) // 越接近 11 越好
          if (!best || rank < best.rank) best = { rank, visFull, W, dd }
        }
      }
    }
  }
}
if (best) {
  console.log('★ 找到满足门禁的权重：')
  console.log('  visFull =', best.visFull)
  console.log('  W =', JSON.stringify(best.W))
  console.log('  dist =', JSON.stringify(best.dd))
  const scores = sample.map((d) => {
    const f = factors(d, best.visFull)
    let s = 0
    for (const [k, w] of Object.entries(best.W)) s += f[k] * w
    return Math.round(clamp01(s) * 100)
  })
  console.log('  ≥78 日期数:', scores.filter((s) => s >= 78).length)
} else {
  console.log('未找到满足门禁的权重，需继续调参')
  // 输出最接近的
}
