#!/usr/bin/env node
/**
 * T09 · 六因子权重标定探索（只读，不写业务文件）
 *
 * 用真实日落窗口数据试不同权重，目标是 300 条中：
 *   - ≥78 分（极高）8~15 天
 *   - 四档（极高≥78 / 较高60-77 / 一般40-59 / 较低<40）都有样本
 * 先修数据源（已完成：真实分层云量），再调权重——不修改任何气象值。
 */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const WEATHER = resolve(__dirname, '../seed/weather-2025.json')
const raw = JSON.parse(await readFile(WEATHER, 'utf8'))

// 复刻 seed.mjs 的选日计划（每月取样），保证标定的样本与最终 300 条一致
let _seed = 20261118
const rnd = () => { _seed = (_seed * 1103515245 + 12345) & 0x7fffffff; return _seed / 0x7fffffff }
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1))

const byMonth = new Map()
for (const d of raw.days) {
  const ym = d.date.slice(0, 7)
  if (!byMonth.has(ym)) byMonth.set(ym, [])
  byMonth.get(ym).push(d)
}
const plan = []
for (const [ym, list] of [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const perMonth = Number(ym.slice(0, 4)) === 2025 ? 8 : 18
  for (let i = 0; i < perMonth && i < list.length; i++) plan.push(list[i])
}
let pad = 0
while (plan.length < 300) plan.push(raw.days[raw.days.length - 1 - pad++])
const sample = plan.slice(-300)
// 打掉 rnd 消耗（与 seed 对齐不重要，这里只用气象字段）
void int

const clamp01 = (n) => Math.max(0, Math.min(1, n))

/** 六因子归一化（各 0~1，越大越利于晚霞） */
function factors(d) {
  const cLow = d.sunsetCloudLow, cMid = d.sunsetCloudMid, cHigh = d.sunsetCloudHigh
  const total = cLow + cMid + cHigh || 1
  const precip = d.sunsetPrecipitation
  const vis = d.visibilityProxy
  const hum = d.sunsetHumidity
  // 太阳高度角代理：日落窗口云层受光，用日期余弦近似（夏高冬低），再叠加云隙
  const mm = Number(d.date.slice(5, 7))
  const doy = (mm - 1) * 30 + 15
  const solar = (Math.cos((2 * Math.PI * (doy - 172)) / 365) + 1) / 2 // 0~1
  const f = {
    // 1 中云量：中云 40~70% 最佳（染色介质）
    cloudMid: clamp01(1 - Math.abs(cMid - 55) / 55),
    // 2 高云占比：适量高云增加层次，占比 20~40% 好
    highRatio: clamp01(1 - Math.abs(cHigh / total - 0.3) / 0.3),
    // 3 湿度：45~70% 有利
    humidity: clamp01(1 - Math.abs(hum - 57) / 45),
    // 4 能见度：20km 满分
    visibility: clamp01(vis / 20000),
    // 5 太阳高度角：暖季日落角度有利（归一化）
    solar: 0.5 + solar * 0.5,
    // 6 历史成功率：用总降水反向代理（无降水=高成功率）
    success: clamp01(1 - precip * 0.5),
  }
  return f
}

function scoreOf(d, W, synergy = 0) {
  const f = factors(d)
  let s = 0
  for (const [k, w] of Object.entries(W)) s += f[k] * w
  // 多因子协同：晚霞需多条件同时满足。所有因子都较优时（取最小值高）给加成，
  // 只有"全优日"才进入极高档，形成自然分层。synergy=0 表示不加成。
  if (synergy > 0) {
    const minF = Math.min(...Object.values(f))
    s += synergy * clamp01((minF - 0.45) / 0.35) // minF>0.45 起奖励，>0.8 满额
  }
  return Math.round(clamp01(s) * 100)
}

function dist(scores) {
  const n = scores.length
  const buckets = {
    extreme: scores.filter((s) => s >= 78).length,
    high: scores.filter((s) => s >= 60 && s < 78).length,
    mid: scores.filter((s) => s >= 40 && s < 60).length,
    low: scores.filter((s) => s < 40).length,
  }
  return { min: Math.min(...scores), max: Math.max(...scores), avg: +(scores.reduce((a, b) => a + b, 0) / n).toFixed(1), ...buckets }
}

// 基准权重（和为 1）
const BASE = { cloudMid: 0.28, highRatio: 0.14, humidity: 0.12, visibility: 0.14, solar: 0.12, success: 0.20 }
const scenarios = [
  ['基准', BASE],
  ['云权重↑', { ...BASE, cloudMid: 0.36, highRatio: 0.18, success: 0.16 }],
  ['云+visibility↑', { ...BASE, cloudMid: 0.34, highRatio: 0.16, visibility: 0.18, success: 0.12 }],
  ['成功(无雨)权重↑', { ...BASE, cloudMid: 0.30, success: 0.28, highRatio: 0.12, solar: 0.10 }],
  ['湿度权重↓', { ...BASE, humidity: 0.06, cloudMid: 0.32, highRatio: 0.17 }],
]

for (const [name, W] of scenarios) {
  const sum = Object.values(W).reduce((a, b) => a + b, 0)
  const norm = Object.fromEntries(Object.entries(W).map(([k, v]) => [k, v / sum]))
  for (const syn of [0, 0.12, 0.18, 0.24]) {
    const d = dist(sample.map((day) => scoreOf(day, norm, syn)))
    const ok = d.extreme >= 8 && d.extreme <= 15 && d.high > 0 && d.mid > 0 && d.low > 0
    console.log(`${ok ? '★' : ' '} ${name.padEnd(12)} syn=${syn} min=${d.min} max=${d.max} avg=${d.avg} | 极高=${d.extreme} 较高=${d.high} 一般=${d.mid} 较低=${d.low}`)
  }
}

// 输出基准下 ≥78 的样本日期，供核对真实性
console.log('\n基准方案 ≥78 的日期（前 20）：')
const d0 = dist(sample.map((day) => scoreOf(day, BASE)))
void d0
sample.map((day) => ({ date: day.date, s: scoreOf(day, BASE) }))
  .filter((x) => x.s >= 78).slice(0, 20)
  .forEach((x) => console.log(`  ${x.date}  score=${x.s}  sunsetCloudMid=${dayById(x.date).sunsetCloudMid} precip=${dayById(x.date).sunsetPrecipitation}`))

function dayById(date) { return raw.days.find((d) => d.date === date) || {} }
