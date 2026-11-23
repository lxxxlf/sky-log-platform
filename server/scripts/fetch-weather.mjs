#!/usr/bin/env node
/**
 * T02 · 真实气象底数抓取
 *
 * 从 Open-Meteo Archive API 拉取北京逐小时历史归档，按天聚合成演示数据的唯一底数。
 * 硬约束：不产生任何随机气象值；visibility / 分层云量由真实云量与湿度确定性推导，
 * 并在文件里标注 derived，便于答辩时说明"图表数据来自真实气象记录"。
 *
 * 用法：
 *   node scripts/fetch-weather.mjs            # 文件已存在则跳过（避免每次都打网络）
 *   node scripts/fetch-weather.mjs --force    # 强制重新拉取
 */
import { writeFile, access, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(__dirname, '../seed/weather-2025.json')

const CITY = { name: '北京', latitude: 39.9042, longitude: 116.4074 }
const START = '2025-01-01'
const END = '2026-11-15'
// T09：加入 Open-Meteo 真实分层云量（已验证 archive 接口提供 cloud_cover_low/mid/high）
const FIELDS = 'temperature_2m,relative_humidity_2m,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,wind_speed_10m,precipitation'

const round1 = (n) => Math.round(n * 10) / 10
const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0)

function buildUrl() {
  const p = new URLSearchParams({
    latitude: String(CITY.latitude),
    longitude: String(CITY.longitude),
    start_date: START,
    end_date: END,
    hourly: FIELDS,
    timezone: 'Asia/Shanghai'
  })
  return `https://archive-api.open-meteo.com/v1/archive?${p}`
}

async function fetchWithRetry(url, times = 3) {
  let last
  for (let i = 1; i <= times; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30000) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.json()
    } catch (e) {
      last = e
      process.stderr.write(`  [retry ${i}/${times}] ${e.message}\n`)
    }
  }
  throw last
}

/** 能见度代理：由真实云量与湿度线性推导（归档接口不提供 visibility） */
function visibilityProxy(cloud, humidity) {
  return Math.max(1000, Math.min(30000, Math.round(30000 - cloud * 180 - humidity * 100)))
}

/** 日落观测窗口（当地 16:00-19:00）——晚霞只在这个时段形成，日均值会抹平峰值 */
const SUNSET_WINDOW = [16, 19]

function aggregate(json) {
  const h = json?.hourly
  if (!h?.time?.length) throw new Error('响应中缺少 hourly.time')
  const byDay = new Map()
  for (let i = 0; i < h.time.length; i++) {
    const day = h.time[i].slice(0, 10)
    const hour = Number(h.time[i].slice(11, 13))
    if (!byDay.has(day)) {
      byDay.set(day, {
        t: [], rh: [], cc: [], ccl: [], ccm: [], cch: [], ws: [], pr: 0,
        // 日落窗口独立收集（T09：修「日均抹平峰值」根因）
        sunCc: [], sunCcl: [], sunCcm: [], sunCch: [], sunWs: [], sunRh: [], sunPr: 0
      })
    }
    const b = byDay.get(day)
    const t = h.temperature_2m?.[i]
    const rh = h.relative_humidity_2m?.[i]
    const cc = h.cloud_cover?.[i]
    const ccl = h.cloud_cover_low?.[i]
    const ccm = h.cloud_cover_mid?.[i]
    const cch = h.cloud_cover_high?.[i]
    const ws = h.wind_speed_10m?.[i]
    const pr = h.precipitation?.[i]
    if (typeof t === 'number') b.t.push(t)
    if (typeof rh === 'number') b.rh.push(rh)
    if (typeof cc === 'number') b.cc.push(cc)
    if (typeof ccl === 'number') b.ccl.push(ccl)
    if (typeof ccm === 'number') b.ccm.push(ccm)
    if (typeof cch === 'number') b.cch.push(cch)
    if (typeof ws === 'number') b.ws.push(ws)
    if (typeof pr === 'number') b.pr += pr

    // 日落窗口聚合（真实值，不派生）
    const inWindow = hour >= SUNSET_WINDOW[0] && hour < SUNSET_WINDOW[1]
    if (inWindow) {
      if (typeof cc === 'number') b.sunCc.push(cc)
      if (typeof ccl === 'number') b.sunCcl.push(ccl)
      if (typeof ccm === 'number') b.sunCcm.push(ccm)
      if (typeof cch === 'number') b.sunCch.push(cch)
      if (typeof ws === 'number') b.sunWs.push(ws)
      if (typeof rh === 'number') b.sunRh.push(rh)
      if (typeof pr === 'number') b.sunPr += pr
    }
  }
  const days = []
  for (const [date, b] of [...byDay.entries()].sort(([a], [z]) => a.localeCompare(z))) {
    if (!b.cc.length) continue // 云量缺失的整天直接跳过，避免伪造
    const cloud = round1(avg(b.cc))
    const humidity = round1(avg(b.rh))
    // T09：分层云量用 Open-Meteo 真实字段；缺样本时回退到总云量比例推导并标 derivedCloud=false
    const hasLayers = b.ccl.length > 0 && b.ccm.length > 0 && b.cch.length > 0
    // 日落窗口：优先真实值；无窗口样本时回退全天值并标 derivedSunset
    const hasSunset = b.sunCc.length > 0
    days.push({
      date,
      // 全天平均（用于天气描述）
      cloudCoverMean: cloud,
      humidityMean: humidity,
      windMean: round1(avg(b.ws)),
      tempMean: round1(avg(b.t)),
      precipitationSum: round1(b.pr),
      // 真实分层云量（T09：不再 derived）
      cloudLow: hasLayers ? round1(avg(b.ccl)) : round1(cloud * 0.3),
      cloudMid: hasLayers ? round1(avg(b.ccm)) : round1(cloud * 0.45),
      cloudHigh: hasLayers ? round1(avg(b.cch)) : round1(cloud * 0.25),
      derivedCloud: !hasLayers,
      // 日落窗口真实值（T09 新增，晚霞评分的输入）
      sunsetCloudCover: hasSunset ? round1(avg(b.sunCc)) : cloud,
      sunsetCloudLow: hasSunset ? round1(avg(b.sunCcl)) : (hasLayers ? round1(avg(b.ccl)) : round1(cloud * 0.3)),
      sunsetCloudMid: hasSunset ? round1(avg(b.sunCcm)) : (hasLayers ? round1(avg(b.ccm)) : round1(cloud * 0.45)),
      sunsetCloudHigh: hasSunset ? round1(avg(b.sunCch)) : (hasLayers ? round1(avg(b.cch)) : round1(cloud * 0.25)),
      sunsetWind: hasSunset ? round1(avg(b.sunWs)) : round1(avg(b.ws)),
      sunsetHumidity: hasSunset ? round1(avg(b.sunRh)) : humidity,
      sunsetPrecipitation: round1(b.sunPr),
      derivedSunset: !hasSunset,
      // 能见度代理：归档接口不提供，由真实云量与湿度确定性推导（保留，标 derived）
      visibilityProxy: visibilityProxy(cloud, humidity),
      derived: true
    })
  }
  return days
}

async function main() {
  const force = process.argv.includes('--force')
  if (!force) {
    try {
      await access(OUT)
      console.log(`已存在 ${OUT}，跳过网络请求（加 --force 强制刷新）`)
      return
    } catch { /* 不存在，继续 */ }
  }
  const url = buildUrl()
  console.log('拉取', url)
  const json = await fetchWithRetry(url)
  const days = aggregate(json)
  if (days.length < 300) throw new Error(`聚合天数异常：${days.length}`)
  const out = {
    meta: {
      source: 'Open-Meteo Archive API (CC BY 4.0)',
      requestUrl: url,
      city: CITY.name,
      latitude: CITY.latitude,
      longitude: CITY.longitude,
      timezone: 'Asia/Shanghai',
      generatedAt: new Date().toISOString(),
      dayCount: days.length,
      coverage: `${days[0].date} ~ ${days[days.length - 1].date}`,
      hourlyUnits: json.hourly_units ?? null,
      derivedFields: ['visibilityProxy'],
      sunsetWindow: '16:00-19:00 Asia/Shanghai',
      note: 'T09：cloudLow/Mid/High 与 sunset* 均为 Open-Meteo 真实分层/分时段归档值（非推导）；仅 visibilityProxy 由真实云量与湿度确定性推导。derivedCloud/derivedSunset 标记回退，全量均为 false 表示全部真实。'
    },
    days
  }
  await mkdir(dirname(OUT), { recursive: true })
  await writeFile(OUT, JSON.stringify(out, null, 2), 'utf8')
  console.log(`已写入 ${OUT}：${days.length} 天真实气象（${out.meta.coverage}）`)
}

main().catch((e) => { console.error('生成失败：', e); process.exit(1) })
