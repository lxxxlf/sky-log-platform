import { MOCK_RECORDS, MOCK_CITIES, calcSunsetScore, weatherDescOf, formatDateTime } from '@/mock/data'
import { attachImages, skyImage } from '@/utils/skyImage'

// 全局可变数据（模拟后端数据库）
let DB = attachImages(MOCK_RECORDS.map((r) => ({ ...r })))
let nextId = 9000

const delay = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms))

function paginate(list, page = 1, size = 12) {
  const start = (page - 1) * size
  return {
    total: list.length,
    page,
    size,
    list: list.slice(start, start + size)
  }
}

export const mockApi = {
  // ===== 认证 =====
  async login({ username, password }) {
    await delay(320)
    if (!username || !password) throw new Error('请输入用户名和密码')
    const isAdmin = username === 'admin'
    return {
      token: 'mock-token-' + Date.now(),
      user: {
        id: isAdmin ? 1 : 2,
        username,
        nickname: isAdmin ? '管理员' : username,
        avatar: '',
        role: isAdmin ? 'ADMIN' : 'USER',
        bio: isAdmin ? '课程设计项目管理员' : '爱拍天空的摄影爱好者'
      }
    }
  },

  async register({ username, password, nickname }) {
    await delay(320)
    if (!username || !password) throw new Error('请输入用户名和密码')
    if (password.length < 6) throw new Error('密码至少 6 位')
    return {
      token: 'mock-token-' + Date.now(),
      user: { id: Date.now(), username, nickname: nickname || username, avatar: '', role: 'USER', bio: '' }
    }
  },

  async getProfile() {
    await delay(150)
    const raw = JSON.parse(localStorage.getItem('sk_user') || '{}')
    return { code: 200, data: raw.user || { id: 1, username: 'demo', nickname: '演示用户', role: 'USER' } }
  },

  // ===== 记录 =====
  async getRecords(params = {}) {
    await delay()
    const { page = 1, size = 12, city, weatherDesc, minScore, maxScore, keyword, startDate, endDate } =
      params
    let list = [...DB]
    if (city) list = list.filter((r) => r.cityName === city)
    if (weatherDesc) list = list.filter((r) => r.weatherDesc === weatherDesc)
    if (minScore != null) list = list.filter((r) => r.sunsetScore >= minScore)
    if (maxScore != null) list = list.filter((r) => r.sunsetScore <= maxScore)
    if (keyword) {
      const k = keyword.toLowerCase()
      list = list.filter(
        (r) =>
          (r.title || '').toLowerCase().includes(k) ||
          (r.description || '').toLowerCase().includes(k) ||
          (r.cityName || '').includes(k)
      )
    }
    if (startDate) list = list.filter((r) => r.shootTime >= startDate)
    if (endDate) list = list.filter((r) => r.shootTime <= endDate + ' 23:59:59')
    list.sort((a, b) => b.shootTimeTs - a.shootTimeTs)
    return { code: 200, data: paginate(list, page, size) }
  },

  async getRecord(id) {
    await delay(160)
    const rec = DB.find((r) => r.id === Number(id))
    if (!rec) throw new Error('记录不存在')
    return { code: 200, data: rec }
  },

  async createRecord(payload) {
    await delay(400)
    const {
      title,
      description,
      shootTime,
      cityName,
      latitude,
      longitude,
      temperature,
      humidity,
      cloudCover,
      cloudLow,
      cloudMid,
      cloudHigh,
      windSpeed,
      visibility,
      precipitation,
      sunrise,
      sunset,
      tags,
      imageSeed
    } = payload

    const score = calcSunsetScore(cloudHigh || 0, cloudMid || 0, precipitation || 0, windSpeed || 0, visibility || 0)
    const rec = {
      id: ++nextId,
      title: title || '未命名天空记录',
      description: description || '',
      imageUrl: skyImage(imageSeed || nextId, score),
      shootTime,
      shootTimeTs: new Date(shootTime.replace(/-/g, '/')).getTime() || Date.now(),
      cityName: cityName || '未知',
      latitude,
      longitude,
      coordSystem: 'GCJ02',
      temperature,
      humidity,
      cloudCover,
      cloudLow,
      cloudMid,
      cloudHigh,
      windSpeed,
      windDirection: 0,
      visibility,
      precipitation,
      sunrise,
      sunset,
      weatherDesc: weatherDescOf(cloudCover, precipitation),
      sunsetScore: score,
      aiCaption: '',
      tags: tags || [],
      likeCount: 0,
      viewCount: 0,
      visibilityScope: 'PUBLIC',
      featured: false,
      createdAt: formatDateTime(new Date())
    }
    DB = [rec, ...DB]
    return { code: 200, data: rec, message: '记录已保存，气象数据已绑定' }
  },

  async updateRecord(id, payload) {
    await delay(320)
    DB = DB.map((r) => (r.id === Number(id) ? { ...r, ...payload } : r))
    return { code: 200, message: '更新成功' }
  },

  async deleteRecord(id) {
    await delay(260)
    DB = DB.filter((r) => r.id !== Number(id))
    return { code: 200, message: '删除成功' }
  },

  async toggleLike(id) {
    await delay(120)
    let liked = false
    DB = DB.map((r) => {
      if (r.id === Number(id)) {
        liked = !r._liked
        return { ...r, likeCount: r.likeCount + (liked ? 1 : -1), _liked: liked }
      }
      return r
    })
    return { code: 200, data: { liked, likeCount: DB.find((r) => r.id === Number(id))?.likeCount || 0 } }
  },

  // ===== 时间轴 / 热力图 =====
  async getTimeline() {
    await delay(220)
    const groups = {}
    DB.forEach((r) => {
      const key = r.shootTime.slice(0, 7)
      if (!groups[key]) groups[key] = []
      groups[key].push(r)
    })
    const list = Object.keys(groups)
      .sort((a, b) => b.localeCompare(a))
      .map((key) => {
        const items = groups[key]
        const avgScore = Math.round(items.reduce((s, r) => s + r.sunsetScore, 0) / items.length)
        const [y, m] = key.split('-')
        return { month: key, year: y, monthLabel: `${y} 年 ${Number(m)} 月`, count: items.length, avgScore, items }
      })
    return { code: 200, data: list }
  },

  async getCheckinMap() {
    await delay(240)
    const map = {}
    DB.forEach((r) => {
      const d = r.shootTime.slice(0, 10)
      if (!map[d]) map[d] = { date: d, count: 0, cloudSum: 0 }
      map[d].count++
      map[d].cloudSum += r.cloudCover
    })
    const data = Object.values(map).map((item) => ({
      ...item,
      avgCloud: Math.round(item.cloudSum / item.count)
    }))
    return { code: 200, data }
  },

  // ===== 分析 =====
  async getSummary() {
    await delay(200)
    const cities = new Set(DB.map((r) => r.cityName))
    const days = new Set(DB.map((r) => r.shootTime.slice(0, 10)))
    const avgCloud = Math.round(DB.reduce((s, r) => s + r.cloudCover, 0) / DB.length)
    const best = DB.reduce((m, r) => (r.sunsetScore > m.sunsetScore ? r : m), DB[0])
    const counts = { 晴: 0, 多云: 0, 阴: 0, 雨: 0 }
    DB.forEach((r) => counts[r.weatherDesc]++)
    const fav = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]
    return {
      code: 200,
      data: {
        totalRecords: DB.length,
        cityCount: cities.size,
        observeDays: days.size,
        avgCloud,
        avgScore: Math.round(DB.reduce((s, r) => s + r.sunsetScore, 0) / DB.length),
        topScore: best?.sunsetScore || 0,
        favoriteWeather: fav[0],
        topCity: [...cities].sort(
          (a, b) => DB.filter((r) => r.cityName === b).length - DB.filter((r) => r.cityName === a).length
        )[0]
      }
    }
  },

  async getCloudTrend(params = {}) {
    await delay(240)
    const { granularity = 'month' } = params
    const buckets = {}
    DB.forEach((r) => {
      let key
      if (granularity === 'day') key = r.shootTime.slice(0, 10)
      else if (granularity === 'week') {
        const d = new Date(r.shootTime.replace(/-/g, '/'))
        const day = (d.getDay() + 6) % 7
        d.setDate(d.getDate() - day)
        key = d.toISOString().slice(0, 10)
      } else key = r.shootTime.slice(0, 7)
      if (!buckets[key]) buckets[key] = { key, cloudSum: 0, tempSum: 0, humSum: 0, n: 0 }
      buckets[key].cloudSum += r.cloudCover
      buckets[key].tempSum += r.temperature
      buckets[key].humSum += r.humidity
      buckets[key].n++
    })
    const list = Object.values(buckets)
      .sort((a, b) => a.key.localeCompare(b.key))
      .map((b) => ({
        date: b.key,
        cloudCover: Math.round(b.cloudSum / b.n),
        temperature: Math.round((b.tempSum / b.n) * 10) / 10,
        humidity: Math.round(b.humSum / b.n),
        count: b.n
      }))
    return { code: 200, data: list }
  },

  async getWeatherPie() {
    await delay(180)
    const counts = { 晴: 0, 多云: 0, 阴: 0, 雨: 0 }
    DB.forEach((r) => counts[r.weatherDesc]++)
    return {
      code: 200,
      data: Object.entries(counts).map(([name, value]) => ({ name, value }))
    }
  },

  async getMonthlyHeatmap() {
    await delay(220)
    const years = [...new Set(DB.map((r) => r.shootTime.slice(0, 4)))].sort()
    const cells = []
    DB.forEach((r) => {
      const y = r.shootTime.slice(0, 4)
      const m = Number(r.shootTime.slice(5, 7))
      const key = `${y}-${m}`
      let found = cells.find((c) => c.key === key)
      if (!found) {
        found = { key, year: y, month: m, count: 0, cloudSum: 0, scoreSum: 0 }
        cells.push(found)
      }
      found.count++
      found.cloudSum += r.cloudCover
      found.scoreSum += r.sunsetScore
    })
    const data = years.map((y) => ({
      year: y,
      months: Array.from({ length: 12 }, (_, i) => {
        const m = i + 1
        const c = cells.find((x) => x.key === `${y}-${m}`)
        return {
          month: m,
          count: c?.count || 0,
          avgCloud: c ? Math.round(c.cloudSum / c.count) : 0,
          avgScore: c ? Math.round(c.scoreSum / c.count) : 0
        }
      })
    }))
    return { code: 200, data }
  },

  async getScatter() {
    await delay(200)
    return {
      code: 200,
      data: DB.map((r) => ({
        id: r.id,
        temperature: r.temperature,
        cloudCover: r.cloudCover,
        humidity: r.humidity,
        sunsetScore: r.sunsetScore,
        cityName: r.cityName,
        shootTime: r.shootTime.slice(0, 10)
      }))
    }
  },

  async getBestDays(limit = 10) {
    await delay(200)
    const data = [...DB]
      .sort((a, b) => b.sunsetScore - a.sunsetScore)
      .slice(0, limit)
      .map((r) => ({
        id: r.id,
        title: r.title,
        cityName: r.cityName,
        shootTime: r.shootTime,
        sunsetScore: r.sunsetScore,
        weatherDesc: r.weatherDesc,
        temperature: r.temperature,
        cloudCover: r.cloudCover,
        windSpeed: r.windSpeed,
        visibility: r.visibility,
        imageUrl: r.imageUrl
      }))
    return { code: 200, data }
  },

  async getAnnualReport(year = '2026') {
    await delay(280)
    const yearRecords = DB.filter((r) => r.shootTime.startsWith(year))
    const days = new Set(yearRecords.map((r) => r.shootTime.slice(0, 10)))
    const first = yearRecords[yearRecords.length - 1]
    const best = yearRecords.reduce((m, r) => (r.sunsetScore > m.sunsetScore ? r : m), yearRecords[0])
    const months = {}
    yearRecords.forEach((r) => {
      const m = r.shootTime.slice(5, 7)
      months[m] = (months[m] || 0) + 1
    })
    const peakMonth = Object.entries(months).sort((a, b) => b[1] - a[1])[0]
    const weatherCount = {}
    yearRecords.forEach((r) => (weatherCount[r.weatherDesc] = (weatherCount[r.weatherDesc] || 0) + 1))
    const favWeather = Object.entries(weatherCount).sort((a, b) => b[1] - a[1])[0]
    const tagCount = {}
    yearRecords.forEach((r) => r.tags.forEach((t) => (tagCount[t] = (tagCount[t] || 0) + 1)))
    const topTags = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).slice(0, 5)

    // 连续打卡
    const sortedDays = [...days].sort()
    let longest = 1
    let cur = 1
    for (let i = 1; i < sortedDays.length; i++) {
      const p = new Date(sortedDays[i - 1])
      const c = new Date(sortedDays[i])
      const diff = (c - p) / 86400000
      cur = diff === 1 ? cur + 1 : 1
      longest = Math.max(longest, cur)
    }

    return {
      code: 200,
      data: {
        year,
        totalRecords: yearRecords.length,
        observeDays: days.size,
        cities: new Set(yearRecords.map((r) => r.cityName)).size,
        firstRecord: first ? { date: first.shootTime.slice(0, 10), city: first.cityName, title: first.title } : null,
        bestRecord: best ? { date: best.shootTime.slice(0, 10), city: best.cityName, score: best.sunsetScore, title: best.title } : null,
        longestStreak: longest,
        peakMonth: peakMonth ? { month: peakMonth[0], count: peakMonth[1] } : null,
        favoriteWeather: favWeather ? { name: favWeather[0], count: favWeather[1] } : null,
        topTags: topTags.map(([name, count]) => ({ name, count })),
        avgCloud: yearRecords.length ? Math.round(yearRecords.reduce((s, r) => s + r.cloudCover, 0) / yearRecords.length) : 0
      }
    }
  },

  // ===== 拍摄点 =====
  async getPoints() {
    await delay(200)
    const map = {}
    DB.forEach((r) => {
      const key = r.cityName
      if (!map[key]) {
        map[key] = {
          id: key,
          name: key + '天台',
          cityName: key,
          province: '',
          latitude: r.latitude,
          longitude: r.longitude,
          coordSystem: 'GCJ02',
          address: key + '市中心',
          count: 0,
          avgScore: 0,
          scoreSum: 0,
          records: []
        }
      }
      map[key].count++
      map[key].scoreSum += r.sunsetScore
      map[key].records.push(r)
      map[key].latitude = (map[key].latitude * (map[key].count - 1) + r.latitude) / map[key].count
      map[key].longitude = (map[key].longitude * (map[key].count - 1) + r.longitude) / map[key].count
    })
    const data = Object.values(map)
      .map((p) => ({ ...p, avgScore: Math.round(p.scoreSum / p.count), records: undefined }))
      .sort((a, b) => b.count - a.count)
    return { code: 200, data }
  },

  // ===== 广场 =====
  async getSquare(params = {}) {
    await delay(220)
    const { sort = 'latest' } = params
    let list = DB.filter((r) => r.visibilityScope === 'PUBLIC')
    if (sort === 'hot') list = list.sort((a, b) => b.likeCount + b.viewCount - (a.likeCount + a.viewCount))
    else if (sort === 'score') list = list.sort((a, b) => b.sunsetScore - a.sunsetScore)
    else list = list.sort((a, b) => b.shootTimeTs - a.shootTimeTs)
    return { code: 200, data: paginate(list, params.page || 1, params.size || 12) }
  },

  async getFeatured() {
    await delay(160)
    return { code: 200, data: DB.filter((r) => r.featured).slice(0, 5) }
  },

  // ===== 知识库 =====
  async getKnowledge() {
    await delay(200)
    return {
      code: 200,
      data: [
        {
          id: 1,
          category: '云状图鉴',
          title: '卷云：天空中的羽毛',
          summary: '位于高空 6-12km，由冰晶构成，常出现在晴朗天气的前兆。',
          cover: 82,
          views: 1284
        },
        {
          id: 2,
          category: '云状图鉴',
          title: '积云：会长大的一朵朵棉花',
          summary: '低层积云由水滴构成，午后发展旺盛，是晴天的标志。',
          cover: 78,
          views: 964
        },
        {
          id: 3,
          category: '云状图鉴',
          title: '层积云：天空的灰色幕布',
          summary: '低层层积云成片覆盖天空，常带来阴天或小雨。',
          cover: 46,
          views: 752
        },
        {
          id: 4,
          category: '拍摄参数',
          title: '火烧云的拍摄参数怎么定',
          summary: '推荐 f/8-f/11、1/60s、ISO 100-400，配合三脚架与手动对焦。',
          cover: 91,
          views: 2103
        },
        {
          id: 5,
          category: '光线时机',
          title: '蓝调时刻：日落后 20 分钟的魔法',
          summary: '日落后天空呈现深蓝色，是拍摄城市与晚霞剪影的最佳时机。',
          cover: 75,
          views: 1631
        },
        {
          id: 6,
          category: '光线时机',
          title: '魔幻时刻：日落前后的短暂窗口',
          summary: '日落前后各 15 分钟，云层被染成橙红，持续时间极短。',
          cover: 95,
          views: 1847
        },
        {
          id: 7,
          category: '术语表',
          title: '看懂天气图上的云量符号',
          summary: '总云量 0-2 成晴、3-7 成多云、8-10 成阴，成数即云量估计。',
          cover: 52,
          views: 623
        },
        {
          id: 8,
          category: '器材保养',
          title: '相机防潮与镜头清洁',
          summary: '从海边带回来的镜头要立刻除湿，否则霉斑会在两周内出现。',
          cover: 40,
          views: 512
        }
      ]
    }
  },

  // ===== AI 助手（规则引擎 + DeepSeek 占位） =====
  async getSunsetForecast() {
    await delay(400)
    const cities = ['北京', '上海', '杭州', '成都', '武汉']
    const base = new Date('2026-10-10T00:00:00')
    const data = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base.getTime() + i * 86400000)
      const cloudLow = Math.round(20 + Math.random() * 50)
      const cloudMid = Math.round(10 + Math.random() * 60)
      const cloudHigh = Math.round(5 + Math.random() * 70)
      const precipitation = Math.random() > 0.7 ? Math.round(Math.random() * 20) / 10 : 0
      const windSpeed = Math.round(Math.random() * 250) / 10
      const visibility = Math.round((5000 + Math.random() * 20000) / 100) * 100
      const cloudCover = Math.min(100, cloudLow + cloudMid + cloudHigh)
      const score = calcSunsetScore(cloudHigh, cloudMid, precipitation, windSpeed, visibility)
      const sunsetTime = `${d.getMonth() + 1}月${d.getDate()}日 17:${String(38 + Math.floor(Math.random() * 12)).padStart(2, '0')}`
      return {
        date: `${d.getMonth() + 1}/${d.getDate()}`,
        weekday: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()],
        cityName: cities[i % cities.length],
        cloudCover,
        cloudLow,
        cloudMid,
        cloudHigh,
        precipitation,
        windSpeed,
        visibility,
        sunsetTime,
        score,
        level: score >= 80 ? '极佳' : score >= 60 ? '良好' : score >= 40 ? '一般' : '较差',
        advice:
          score >= 80
            ? '中层与高层云配合极佳，日落前 40 分钟到位，注意高光溢出。'
            : score >= 60
            ? '云结构不错，日落时会有明显染色，建议提前占位。'
            : score >= 40
            ? '有一些云但层次不足，可以拍但效果有限。'
            : '云量条件不佳，建议改日再试。'
      }
    })
    return { code: 200, data }
  },

  async chat(message) {
    await delay(600)
    // 本地规则回复；接入 DeepSeek 后改为转发后端 /api/ai/chat
    const answers = {
      晚霞: '判断晚霞有三大要素：① 中高层云（积云/层积云/卷云）要存在，低云不能太多；② 降水量接近 0；③ 风速小于 15 km/h。平台里每条记录都存了 cloud_high / cloud_mid / precipitation / wind_speed，可以直接看趋势验证。',
      火烧云: '火烧云 = 晚霞的高配版本，要求太阳落山时天空中层高云呈块状分布。判断指标：sunset_score ≥ 80。你的历史最高分记录可用于对照学习。',
      拍照: '拍摄晚霞建议：光圈 f/8-f/11 保留层次，快门 1/60s 左右避免拖影，ISO 压到 100-400，三脚架固定后手动对焦到无穷远。曝光补偿 -0.3EV 至 -0.7EV 保住高光。',
      云量: '总云量 0-2 成是晴、3-7 成多云、8-10 成阴。晚霞最佳组合是中高层云 4-7 成、低云 0-3 成。',
      星空: '拍星空要避开月光强的夜晚，云量低于 3 成最佳。用 f/2.8 光圈、ISO 3200、快门 20s 起步。'
    }
    const key = Object.keys(answers).find((k) => message.includes(k))
    return {
      code: 200,
      data: {
        content:
          key !== undefined
            ? answers[key]
            : '我可以从这些角度帮你分析天空：晚霞成因与判断标准、拍摄参数建议、云量与天气的关系、星空拍摄条件。你的每条记录都绑定了温度、湿度、云量分项、风速、能见度，可以随时让我做趋势分析。',
        engine: 'rule',
        suggestions: ['晚霞怎么形成的', '火烧云拍摄参数', '云量多少最好出片', '什么天气适合拍星空']
      }
    }
  },

  async generateCaption(record) {
    await delay(500)
    const t = record.temperature
    const c = record.cloudCover
    const mood = c < 25 ? '通透' : c < 60 ? '层次分明' : '厚重'
    const temp = t > 22 ? '余温尚在' : t > 10 ? '微凉' : '清冷'
    return {
      code: 200,
      data: {
        caption: `${record.cityName}的${record.weatherDesc}天，${temp}、${mood}，云量 ${c}%。${record.sunsetScore >= 80 ? '这是一次值得记住的光线。' : '光线平淡，但值得记录。'}`
      }
    }
  }
}

export default mockApi
