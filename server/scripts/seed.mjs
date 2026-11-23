#!/usr/bin/env node
/**
 * T02 · 演示记录生成器（确定性 · 零随机）
 *
 * 数据来源：../seed/weather-2025.json 的 684 天真实历史气象。
 * 输出：backend/src/main/resources/seed/demo-records.json（300 条，供 Java DataSeeder 读取）。
 *
 * 硬约束：
 *  - 所有气象字段查表得到，禁止使用运行时随机函数；
 *  - 伪随机仅用固定种子的 LCG，重复执行结果逐字节一致（幂等）；
 *  - 固定 id 1..300，reset 时先删后插，重复执行条数与内容完全一致；
 *  - 出片指数用与 Java SunsetScoreCalculator 完全相同的公式重算，可反查。
 *
 * 用法：node scripts/seed.mjs
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const WEATHER = resolve(__dirname, '../seed/weather-2025.json')
const OUT = resolve(__dirname, '../../backend/src/main/resources/seed/demo-records.json')

// 固定种子 LCG（数值来自确定性常量，无运行时随机调用）
let _seed = 20261118
function rnd() {
  _seed = (_seed * 1103515245 + 12345) & 0x7fffffff
  return _seed / 0x7fffffff
}
const pick = (arr) => arr[Math.floor(rnd() * arr.length)]
const int = (min, max) => min + Math.floor(rnd() * (max - min + 1))
const r1 = (n) => Math.round(n * 10) / 10

const CITIES = [
  ['北京', 39.9042, 116.4074], ['上海', 31.2304, 121.4737],
  ['杭州', 30.2741, 120.1551], ['成都', 30.5728, 104.0668],
  ['广州', 23.1291, 113.2644], ['西安', 34.3416, 108.9398],
  ['武汉', 30.5928, 114.3055], ['青岛', 36.0671, 120.3826],
  ['昆明', 25.0389, 102.7183], ['厦门', 24.4798, 118.0894]
]
const TITLES = [
  '晚霞烧透了半边天', '今天的云像棉花糖', '火烧云预警', '蓝调时刻的城市上空',
  '层积云压得很低', '夕阳穿过云隙', '清晨的卷云', '暮色四合',
  '云海翻涌', '日落前十分钟的天空', '整片天都被染成粉色', '秋日高远的天空'
]

/**
 * T09 六因子晚霞指数——与 server/src/services/sunsetScore.ts 及
 * backend/SunsetScoreCalculator.java 完全一致的镜像实现。
 * 权重由 scripts/calibrate2.mjs 在 300 条真实样本上标定得到（详见该脚本与阶段二验收报告）。
 */
const WEIGHTS = { cloudMid: 0.32, highRatio: 0.14, lowClear: 0.10, visibility: 0.10, solar: 0.10, success: 0.24 }
const VIS_FULL = 8000
const clamp01 = (v) => Math.max(0, Math.min(1, v))
function solarFromDate(dateStr) {
  const mm = Number(dateStr.slice(5, 7))
  const doy = (mm - 1) * 30 + 15
  return (Math.cos((2 * Math.PI * (doy - 172)) / 365) + 1) / 2
}
function sunsetScore(day) {
  const cl = day.sunsetCloudLow, cm = day.sunsetCloudMid, ch = day.sunsetCloudHigh
  const pr = day.sunsetPrecipitation, vis = day.visibilityProxy
  const solar = solarFromDate(day.date)
  const total = cl + cm + ch
  const f = {
    cloudMid: clamp01(1 - Math.abs(cm - 57) / 60),
    highRatio: total > 0 ? clamp01(1 - Math.abs(ch / total - 0.32) / 0.35) : 0.5,
    lowClear: clamp01(1 - cl / 70),
    visibility: clamp01(vis / VIS_FULL),
    solar: 0.65 + solar * 0.35,
    success: clamp01(1 - pr * 0.6),
  }
  let s = 0
  for (const k of Object.keys(WEIGHTS)) s += f[k] * WEIGHTS[k]
  return Math.round(clamp01(s) * 100)
}
function weatherDesc(cloudCover, precipitation) {
  if (precipitation > 1) return '雨'
  if (cloudCover <= 20) return '晴'
  if (cloudCover <= 60) return '多云'
  return '阴'
}
/** 北京纬度下日出日落的确定性近似（按月份，非随机，仅用于展示快照） */
function solarTimes(dateStr) {
  const [, mm] = dateStr.split('-').map(Number)
  // 夏至日长、冬至日短，用余弦近似，纬度取北京 39.9°N
  const dayOfYearApprox = (mm - 1) * 30 + 15
  const delta = Math.cos((2 * Math.PI * (dayOfYearApprox - 172)) / 365) * 0.36
  const sunriseMin = Math.round(6 * 60 + 0 - delta * 60)   // 约 5:24 ~ 6:36
  const sunsetMin = Math.round(18 * 60 + 0 + delta * 60)   // 约 17:24 ~ 18:36
  return { sunriseMin, sunsetMin }
}
function fmtMin(dayStr, minutes) {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0')
  const m = String(minutes % 60).padStart(2, '0')
  return `${dayStr} ${h}:${m}:00`
}

function buildDates(days) {
  // 300 条：2025 年 100 条（每月约 8），2026 年 1-11 月 200 条（每月约 18）
  const byMonth = new Map()
  for (const d of days) {
    const ym = d.date.slice(0, 7)
    if (!byMonth.has(ym)) byMonth.set(ym, [])
    byMonth.get(ym).push(d)
  }
  const plan = []
  for (const [ym, list] of [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const year = Number(ym.slice(0, 4))
    const perMonth = year === 2025 ? 8 : 18
    for (let i = 0; i < perMonth && i < list.length; i++) plan.push(list[i])
  }
  // 补足/裁剪到恰好 300（补最近日期，保证当年有数据）
  let pad = 0
  while (plan.length < 300) plan.push(days[days.length - 1 - pad++])
  return plan.slice(-300)
}

async function main() {
  const raw = JSON.parse(await readFile(WEATHER, 'utf8'))
  const dayMap = new Map(raw.days.map((d) => [d.date, d]))
  const plan = buildDates(raw.days)

  _seed = 20261118 // 重置种子，保证与上一次运行一致
  const records = plan.map((day, i) => {
    const city = CITIES[i % CITIES.length]
    // 拍摄时刻：60% 落在日出/日落窗口（16:30-19:30），40% 白天其他时段
    const hour = rnd() < 0.6 ? int(16, 19) : int(6, 15)
    const minute = int(0, 59)
    const shootDay = day.date
    const shootTime = `${shootDay} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`
    const { sunriseMin, sunsetMin } = solarTimes(shootDay)

    // T09：记录的气象字段改用「日落窗口真实分层云量」，晚霞评分的输入与展示保持一致
    const cl = day.sunsetCloudLow, cm = day.sunsetCloudMid, ch = day.sunsetCloudHigh
    const precip = day.sunsetPrecipitation
    const wind = day.sunsetWind
    const vis = day.visibilityProxy
    const cc = day.sunsetCloudCover

    return {
      id: i + 1,
      userId: 1,
      title: `${city[0]} · ${pick(TITLES)}`,
      description: `拍摄于${city[0]}，自动绑定拍摄时刻真实气象快照。数据来自 Open-Meteo 历史归档（${shootDay}）。`,
      imageUrl: `/demo/sky-${String((i % 24) + 1).padStart(2, '0')}.webp`,
      shootTime,
      pointId: (i % 10) + 1,
      cityName: city[0],
      latitude: r1(city[1]),
      longitude: r1(city[2]),
      coordSystem: 'GCJ02',
      temperature: day.tempMean,
      humidity: day.sunsetHumidity,
      cloudCover: cc,
      cloudLow: cl,
      cloudMid: cm,
      cloudHigh: ch,
      windSpeed: wind,
      windDirection: int(0, 359),
      visibility: vis,
      precipitation: precip,
      sunrise: fmtMin(shootDay, sunriseMin),
      sunset: fmtMin(shootDay, sunsetMin),
      weatherDesc: weatherDesc(cc, precip),
      sunsetScore: sunsetScore(day),
      fetchStatus: 'SUCCESS',
      visibilityScope: rnd() < 0.85 ? 'PUBLIC' : 'PRIVATE',
      featured: rnd() < 0.12 ? 1 : 0,
      likeCount: int(0, 59),
      viewCount: int(40, 939),
      // 反查锚点：证明该条气象来自哪一天的真实归档
      sourceDate: shootDay
    }
  })

  const payload = {
    meta: {
      generator: 'server/scripts/seed.mjs',
      source: '../seed/weather-2025.json',
      generatedAt: raw.meta.generatedAt, // 跟随数据源时间戳，保证重复执行逐字节一致
      count: records.length,
      deterministic: true,
      randomPolicy: '气象字段全部查表；伪随机仅固定种子 LCG 用于标题/时段/互动数；无运行时随机调用',
      idPolicy: '固定 id 1..300；reset 先删后插，重复执行结果一致'
    },
    records
  }
  await mkdir(dirname(OUT), { recursive: true })
  await writeFile(OUT, JSON.stringify(payload, null, 2), 'utf8')
  console.log(`已写入 ${OUT}：${records.length} 条确定性演示记录`)
  const scores = records.map((r) => r.sunsetScore)
  console.log(`出片指数范围 ${Math.min(...scores)}~${Math.max(...scores)}；天气分布：`,
    Object.entries(records.reduce((a, r) => { a[r.weatherDesc] = (a[r.weatherDesc] || 0) + 1; return a }, {})))
}

main().catch((e) => { console.error('生成失败：', e); process.exit(1) })
