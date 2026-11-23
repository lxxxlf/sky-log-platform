/**
 * T08 · 年度天空报告长图（Canvas 2D 手绘 1080×1920）
 *
 * - 固定 1080×1920，按 DPR 缩放保证清晰
 * - await document.fonts.ready 后再绘制，避免中文方块
 * - 图片走同域 URL（/uploads/**、/demo/**），不设置 crossOrigin，避免 canvas 污染
 * - toBlob 导出后 revokeObjectURL 释放内存
 * - 右下角二维码指向项目地址
 */
import QRCode from 'qrcode'

export interface ReportData {
  year: string | number
  totalRecords: number
  observeDays: number
  cities: number
  avgCloud: number
  topScore: number
  longestStreak: number
  topTags?: Array<{ name: string; count: number }>
  firstRecord?: { date: string; city: string; title: string } | null
  bestRecord?: { date: string; city: string; title: string; score: number } | null
  peakMonth?: { month: number; count: number } | null
  favoriteWeather?: { name: string; count: number } | null
  coverUrl?: string
  shareUrl?: string
}

const W = 1080
const H = 1920

/** 绘制并导出长图 Blob；调用方负责 URL.createObjectURL 与 revokeObjectURL */
export async function renderReportImage(data: ReportData): Promise<Blob> {
  // 字体就绪后再画，中文不出现方块
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready
  }

  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2)
  const canvas = document.createElement('canvas')
  canvas.width = W * dpr
  canvas.height = H * dpr
  const ctx = canvas.getContext('2d')!
  ctx.scale(dpr, dpr)

  await drawBackground(ctx, data)
  await drawCover(ctx, data)
  drawHeader(ctx, data)
  drawStats(ctx, data)
  drawStory(ctx, data)
  drawTags(ctx, data)
  await drawQr(ctx, data.shareUrl || defaultShareUrl())
  drawFooter(ctx)

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('长图导出失败')), 'image/png')
  })
}

async function drawBackground(ctx: CanvasRenderingContext2D, data: ReportData) {
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, '#1e3a5f')
  g.addColorStop(0.45, '#2d5a7b')
  g.addColorStop(1, '#0f2537')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  // 装饰光晕
  const glow = ctx.createRadialGradient(W * 0.8, 260, 20, W * 0.8, 260, 500)
  glow.addColorStop(0, 'rgba(251,191,36,0.28)')
  glow.addColorStop(1, 'rgba(251,191,36,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, 900)
  void data
}

async function drawCover(ctx: CanvasRenderingContext2D, data: ReportData) {
  if (!data.coverUrl) return
  try {
    // 同域图片：不设置 crossOrigin，避免 CORS 污染 canvas
    const img = new Image()
    img.src = data.coverUrl
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('封面图加载失败'))
    })
    ctx.save()
    ctx.globalAlpha = 0.28
    const s = Math.max(W / img.width, H / img.height)
    const dw = img.width * s, dh = img.height * s
    ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh)
    ctx.restore()
  } catch {
    // 封面失败不影响主图生成
  }
}

function drawHeader(ctx: CanvasRenderingContext2D, data: ReportData) {
  ctx.textAlign = 'center'
  ctx.fillStyle = '#fbbf24'
  ctx.font = '600 42px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillText(String(data.year), W / 2, 110)
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 72px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillText('我的年度天空报告', W / 2, 200)
  ctx.fillStyle = 'rgba(255,255,255,0.75)'
  ctx.font = '400 34px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillText(`这一年，你抬头看了 ${data.totalRecords} 次天空`, W / 2, 260)
}

function drawStats(ctx: CanvasRenderingContext2D, data: ReportData) {
  const items: Array<[string, string]> = [
    [String(data.totalRecords), '张照片'],
    [String(data.observeDays), '天有记录'],
    [String(data.cities), '座城市'],
    [String(data.longestStreak), '天最长连续'],
  ]
  const boxW = 230, gap = 18, startX = (W - (boxW * 4 + gap * 3)) / 2, y = 340, boxH = 180
  items.forEach(([num, label], i) => {
    const x = startX + i * (boxW + gap)
    ctx.fillStyle = 'rgba(255,255,255,0.10)'
    roundRect(ctx, x, y, boxW, boxH, 18); ctx.fill()
    ctx.textAlign = 'center'
    ctx.fillStyle = '#fbbf24'
    ctx.font = '700 64px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillText(num, x + boxW / 2, y + 90)
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.font = '400 28px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillText(label, x + boxW / 2, y + 140)
  })
  // 云量与最高分
  ctx.fillStyle = '#ffffff'
  ctx.font = '400 36px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(`全年平均云量 ${data.avgCloud}%　·　年度最高出片指数 ${data.topScore} 分`, W / 2, 600)
}

function drawStory(ctx: CanvasRenderingContext2D, data: ReportData) {
  let y = 700
  ctx.textAlign = 'left'
  const sections: Array<[string, string]> = []
  if (data.firstRecord) sections.push(['第一次记录', `${data.firstRecord.date} · ${data.firstRecord.city} · ${data.firstRecord.title || '天空'}`])
  if (data.bestRecord) sections.push(['最出片的一天', `${data.bestRecord.date} · ${data.bestRecord.city} · ${data.bestRecord.score} 分`])
  if (data.peakMonth) sections.push(['最活跃的月份', `${data.peakMonth.month} 月 · ${data.peakMonth.count} 张`])
  if (data.favoriteWeather) sections.push(['最常拍的天气', `${data.favoriteWeather.name} · ${data.favoriteWeather.count} 次`])
  for (const [title, text] of sections) {
    ctx.fillStyle = 'rgba(255,255,255,0.10)'
    roundRect(ctx, 100, y, W - 200, 130, 16); ctx.fill()
    ctx.fillStyle = '#fbbf24'
    ctx.font = '600 30px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillText(title, 130, y + 46)
    ctx.fillStyle = '#ffffff'
    ctx.font = '400 30px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillText(truncate(ctx, text, W - 260), 130, y + 98)
    y += 155
  }
}

function drawTags(ctx: CanvasRenderingContext2D, data: ReportData) {
  const tags = (data.topTags || []).slice(0, 6)
  if (!tags.length) return
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.font = '400 32px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText('年度关键词', 100, 1340)
  let x = 100, y = 1400
  tags.forEach((t) => {
    const text = `${t.name} ${t.count}`
    const w = ctx.measureText(text).width + 36
    if (x + w > W - 100) { x = 100; y += 64 }
    ctx.fillStyle = 'rgba(255,255,255,0.14)'
    roundRect(ctx, x, y - 34, w, 52, 26); ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.font = '400 28px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillText(text, x + 18, y)
    x += w + 14
  })
}

async function drawQr(ctx: CanvasRenderingContext2D, url: string) {
  const size = 150, x = W - size - 70, y = H - size - 70
  ctx.fillStyle = '#ffffff'
  roundRect(ctx, x - 12, y - 12, size + 24, size + 24, 12); ctx.fill()
  await QRCode.toCanvas(url, { margin: 1, width: size, color: { dark: '#0f2537', light: '#ffffff' } })
    .then((qrCanvas: HTMLCanvasElement) => ctx.drawImage(qrCanvas, x, y, size, size))
    .catch(() => { /* 二维码失败不影响主图 */ })
  ctx.fillStyle = '#ffffff'
  ctx.font = '400 22px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('扫码查看', x + size / 2, H - 46)
}

function drawFooter(ctx: CanvasRenderingContext2D) {
  ctx.textAlign = 'center'
  ctx.fillStyle = 'rgba(255,255,255,0.5)'
  ctx.font = '400 24px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillText('天空观测台 · 记录每一次抬头', W / 2, H - 46)
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function truncate(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let s = text
  while (s.length > 2 && ctx.measureText(s + '…').width > maxWidth) s = s.slice(0, -1)
  return s + '…'
}

function defaultShareUrl(): string {
  if (typeof window === 'undefined') return 'https://example.com/sky-log'
  return window.location.origin + window.location.pathname
}

/** 导出并触发下载，完整管理 objectURL 生命周期 */
export async function downloadReportImage(data: ReportData, filename = `sky-report-${data.year}.png`): Promise<void> {
  const blob = await renderReportImage(data)
  const url = URL.createObjectURL(blob)
  try {
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
  } finally {
    URL.revokeObjectURL(url)
  }
}
