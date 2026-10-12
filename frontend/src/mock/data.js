// 伪随机数生成器（固定种子，保证每次生成的数据一致，便于演示与截图）
export function createRandom(seed = 20261010) {
  let s = seed
  return function random() {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

const rnd = createRandom()

const CITIES = [
  { name: '北京', lat: 39.9042, lng: 116.4074 },
  { name: '上海', lat: 31.2304, lng: 121.4737 },
  { name: '杭州', lat: 30.2741, lng: 120.1551 },
  { name: '成都', lat: 30.5728, lng: 104.0668 },
  { name: '广州', lat: 23.1291, lng: 113.2644 },
  { name: '西安', lat: 34.3416, lng: 108.9398 },
  { name: '武汉', lat: 30.5928, lng: 114.3055 },
  { name: '青岛', lat: 36.0671, lng: 120.3826 },
  { name: '昆明', lat: 25.0389, lng: 102.7183 },
  { name: '厦门', lat: 24.4798, lng: 118.0894 }
]

const TITLES = [
  '晚霞烧透了半边天',
  '今天的云像棉花糖',
  '火烧云预警',
  '蓝调时刻的城市上空',
  '层积云压得很低',
  '夕阳穿过云隙',
  '清晨的卷云',
  '银河流过天顶',
  '雨后的彩虹',
  '暮色四合',
  '云海翻涌',
  '日落前十分钟的天空',
  '整片天都被染成粉色',
  '高积云排成整齐的鱼鳞',
  '秋日高远的天空',
  '暴雨前的铅灰色天空'
]

const DESCRIPTIONS = [
  '光圈 f/8，快门 1/60，ISO 100。夕阳把中层云染成橙红色，从西南方向一直延伸到天顶。',
  '三脚架固定，手动对焦到无穷远，曝光补偿 -0.3EV 保住高光。',
  '云层移动很快，拍了大约二十张才选到这张。',
  '手机拍的原图，后期只做了曲线调整，没有其他处理。',
  '这次终于等到了中高层云配合低云层的理想结构。'
]

const TAGS = ['晚霞', '朝霞', '火烧云', '层积云', '积云', '卷云', '星空', '彩虹', '蓝调时刻', '云海']

export function randomDate(days = 365) {
  const end = new Date('2026-09-30T12:00:00')
  const span = days * 24 * 60 * 60 * 1000
  return new Date(end.getTime() - Math.floor(rnd() * span))
}

function pad(n) {
  return String(n).padStart(2, '0')
}

export function formatDateTime(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}:${pad(d.getSeconds())}`
}

// 晚霞出片指数：云量中高层最优、降水低、风小、能见度高
export function calcSunsetScore(cloudHigh, cloudMid, precipitation, windSpeed, visibility) {
  let score = 0
  // 高云 + 中云组合（晚霞最典型的云结构）
  const cloudCombo = Math.min(cloudHigh * 0.55 + cloudMid * 0.45, 100)
  score += cloudCombo * 0.45
  // 低云太多会遮死夕阳，太少又没戏
  score += (1 - Math.abs(45 - 0) / 100) * 0 // 占位，实际在下方处理
  // 降水：0mm 最佳
  score += Math.max(0, 100 - precipitation * 40) * 0.25
  // 风速：0-15 km/h 最佳，太大风云会散
  const windScore = windSpeed <= 15 ? 100 - windSpeed * 2 : Math.max(0, 70 - (windSpeed - 15) * 4)
  score += windScore * 0.15
  // 能见度
  score += Math.min(visibility / 20000, 1) * 100 * 0.15
  return Math.round(Math.min(100, Math.max(0, score)))
}

export function weatherDescOf(cloudCover, precipitation) {
  if (precipitation > 1) return '雨'
  if (cloudCover <= 20) return '晴'
  if (cloudCover <= 60) return '多云'
  return '阴'
}

let seq = 1000
const tagsPool = [...TAGS]

export function genRecords(count = 168) {
  const list = []
  for (let i = 0; i < count; i++) {
    const shootTime = randomDate(365)
    const hour = 17 + Math.floor(rnd() * 3)
    shootTime.setHours(hour, Math.floor(rnd() * 60), 0, 0)

    const city = CITIES[Math.floor(rnd() * CITIES.length)]
    const cloudCover = Math.round(rnd() * 100)
    const cloudLow = Math.round(cloudCover * (rnd() * 0.4))
    const cloudMid = Math.round((cloudCover - cloudLow) * (0.4 + rnd() * 0.3))
    const cloudHigh = cloudCover - cloudLow - cloudMid
    const precipitation = rnd() > 0.85 ? Math.round(rnd() * 30) / 10 : 0
    const windSpeed = Math.round(rnd() * 260) / 10
    const visibility = Math.round((3000 + rnd() * 22000) / 100) * 100
    const temperature = Math.round((-8 + rnd() * 36) * 10) / 10
    const humidity = Math.round(20 + rnd() * 75)

    const tagCount = 1 + Math.floor(rnd() * 3)
    const picked = []
    for (let t = 0; t < tagCount; t++) {
      const idx = Math.floor(rnd() * tagsPool.length)
      if (!picked.includes(tagsPool[idx])) picked.push(tagsPool[idx])
    }

    const sunset = new Date(shootTime)
    sunset.setHours(hour + 1, Math.floor(rnd() * 20), 0, 0)
    const sunrise = new Date(shootTime)
    sunrise.setHours(hour - 7, Math.floor(rnd() * 30), 0, 0)

    list.push({
      id: ++seq,
      title: TITLES[Math.floor(rnd() * TITLES.length)],
      description: DESCRIPTIONS[Math.floor(rnd() * DESCRIPTIONS.length)],
      imageUrl: '',
      coverSeed: seq,
      shootTime: formatDateTime(shootTime),
      shootTimeTs: shootTime.getTime(),
      cityName: city.name,
      latitude: city.lat + (rnd() - 0.5) * 0.3,
      longitude: city.lng + (rnd() - 0.5) * 0.3,
      coordSystem: 'GCJ02',
      temperature,
      humidity,
      cloudCover,
      cloudLow,
      cloudMid,
      cloudHigh,
      windSpeed,
      windDirection: Math.round(rnd() * 360),
      visibility,
      precipitation,
      sunrise: formatDateTime(sunrise),
      sunset: formatDateTime(sunset),
      weatherDesc: weatherDescOf(cloudCover, precipitation),
      sunsetScore: calcSunsetScore(cloudHigh, cloudMid, precipitation, windSpeed, visibility),
      aiCaption: '',
      tags: picked,
      likeCount: Math.floor(rnd() * 60),
      viewCount: 40 + Math.floor(rnd() * 900),
      visibilityScope: rnd() > 0.15 ? 'PUBLIC' : 'PRIVATE',
      featured: rnd() > 0.88,
      createdAt: formatDateTime(shootTime)
    })
  }
  return list.sort((a, b) => b.shootTimeTs - a.shootTimeTs)
}

export const MOCK_RECORDS = genRecords(168)

export const MOCK_CITIES = CITIES.map((c, i) => ({
  ...c,
  id: i + 1,
  name: c.name + (i < 4 ? ' · 常用点' : ''),
  count: MOCK_RECORDS.filter((r) => r.cityName === c.name).length
}))
