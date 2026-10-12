// 生成天空占位图：按晚霞指数映射色调，纯 SVG，无网络依赖
const PALETTES = [
  // 0-20 分：阴冷灰蓝
  ['#4b5563', '#6b7280', '#9ca3af', '#d1d5db'],
  // 20-40 分：淡青灰
  ['#4a6fa5', '#6b9bc4', '#9fc0dd', '#e0eaf2'],
  // 40-60 分：柔和粉紫
  ['#7c6bb0', '#a68fc9', '#d7a8c4', '#f5d9e0'],
  // 60-80 分：橙金晚霞
  ['#c9663f', '#e8964e', '#f5c26b', '#ffe0a3'],
  // 80-100 分：火烧云
  ['#a83c32', '#d9663a', '#f2913f', '#ffc94d']
]

function rand(seed) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return function () {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

export function skyImage(seed = 1, score = 70, width = 640, height = 420) {
  const idx = Math.min(4, Math.max(0, Math.floor(score / 20)))
  const [c1, c2, c3, c4] = PALETTES[idx]
  const r = rand(seed * 7919 + 13)

  // 云带
  let clouds = ''
  const bands = 3 + Math.floor(r() * 3)
  for (let i = 0; i < bands; i++) {
    const cy = height * (0.35 + r() * 0.5)
    const cw = width * (0.3 + r() * 0.5)
    const ch = height * (0.03 + r() * 0.06)
    const cx = width * r() - cw * 0.2
    const op = (0.25 + r() * 0.5).toFixed(2)
    clouds += `<ellipse cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" rx="${cw.toFixed(0)}" ry="${ch.toFixed(
      0
    )}" fill="${c4}" opacity="${op}"/>`
    clouds += `<ellipse cx="${(cx + cw * 0.25).toFixed(0)}" cy="${(cy - ch * 0.5).toFixed(0)}" rx="${(
      cw * 0.6
    ).toFixed(0)}" ry="${(ch * 0.9).toFixed(0)}" fill="${c3}" opacity="${(op * 0.8).toFixed(2)}"/>`
  }

  // 太阳位置（高分更靠近地平线、更大更红）
  const sunX = width * (0.2 + r() * 0.6)
  const sunY = height * (idx >= 3 ? 0.72 + r() * 0.1 : 0.4 + r() * 0.3)
  const sunR = idx >= 3 ? 26 + r() * 14 : 18 + r() * 8
  const sunFill = idx >= 3 ? '#fff3b0' : '#f8fafc'

  // 星星（仅低分夜景出现）
  let stars = ''
  if (idx <= 1) {
    for (let i = 0; i < 14; i++) {
      const sx = width * r()
      const sy = height * r() * 0.6
      stars += `<circle cx="${sx.toFixed(0)}" cy="${sy.toFixed(0)}" r="${(r() * 1.6).toFixed(1)}" fill="#fff" opacity="${(
        0.3 +
        r() * 0.6
      ).toFixed(2)}"/>`
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
<stop offset="0%" stop-color="${c1}"/><stop offset="45%" stop-color="${c2}"/><stop offset="78%" stop-color="${c3}"/><stop offset="100%" stop-color="${c4}"/>
</linearGradient></defs>
<rect width="${width}" height="${height}" fill="url(#g)"/>
${stars}${clouds}
<circle cx="${sunX.toFixed(0)}" cy="${sunY.toFixed(0)}" r="${sunR.toFixed(0)}" fill="${sunFill}" opacity="0.95"/>
<rect y="${(height * 0.88).toFixed(0)}" width="${width}" height="${(height * 0.12).toFixed(
    0
  )}" fill="#1f2937" opacity="0.35"/>
</svg>`

  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}

// 补全所有记录的封面图
export function attachImages(records) {
  return records.map((rec) => ({
    ...rec,
    imageUrl: skyImage(rec.coverSeed, rec.sunsetScore)
  }))
}
