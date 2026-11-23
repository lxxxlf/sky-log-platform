import request from './request'
import mockApi from './mockApi'

/**
 * 统一 API 出口
 *
 * 通过 VITE_USE_MOCK 开关在「Mock 数据」与「真实后端」之间切换，
 * 页面代码只依赖这里的对象形状，无需感知当前处于哪种模式。
 * 开发期不用启动后端也能完整浏览页面，联调时把开关改成 false 即可。
 *
 * 形状约定：两种模式对外都返回「已解包的业务数据」——
 * 真实模式由 request.js 拦截器剥掉 { code, message, data } 信封；
 * Mock 模式由下面unwrapMock 剥掉同样的一层信封。
 */
const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

/**
 * 剥掉 Mock 的 { code, data } 信封，并补上 data 自引用，
 * 使Mock 与真实模式的返回形状完全一致（详见 request.js 中的说明）
 */
const unwrapMock = (promise) =>
  Promise.resolve(promise).then((res) => {
    if (res && typeof res === 'object' && 'code' in res && 'data' in res) {
      const data = res.data
      if (data !== null && typeof data === 'object') data.data = data
      return data
    }
    return res
  })

/** 包装：Mock 模式走本地假数据，真实模式走 HTTP */
const pick = (realFn, mockFn) => (...args) =>
  USE_MOCK ? unwrapMock(mockFn(...args)) : realFn(...args)

// ---------------- 认证 ----------------

export const authApi = {
  login: pick(
    (data) => request.post('/auth/login', data),
    mockApi.login
  ),
  register: pick(
    (data) => request.post('/auth/register', data),
    mockApi.register
  ),
  getProfile: pick(
    () => request.get('/auth/me'),
    mockApi.getProfile
  ),
  updateProfile: pick(
    (data) => request.put('/auth/profile', data),
    () => ({})
  ),
  changePassword: pick(
    (data) => request.put('/auth/password', data),
    () => ({})
  ),
  logout: pick(
    () => request.post('/auth/logout'),
    () => ({})
  )
}

// ---------------- 天空记录 ----------------

export const recordApi = {
  getRecords: pick(
    (params) => request.get('/records', { params }),
    mockApi.getRecords
  ),
  getRecord: pick(
    (id) => request.get(`/records/${id}`),
    mockApi.getRecord
  ),
  /** 上传照片 + 元数据（multipart，meta 为 JSON 字符串） */
  createRecord: pick(
    (formData) => request.post('/records', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    }),
    mockApi.createRecord
  ),
  updateRecord: pick(
    (id, data) => request.put(`/records/${id}`, data),
    mockApi.updateRecord
  ),
  deleteRecord: pick(
    (id) => request.delete(`/records/${id}`),
    mockApi.deleteRecord
  ),
  toggleLike: pick(
    (id) => request.post(`/records/${id}/like`),
    mockApi.toggleLike
  ),
  getTimeline: pick(
    () => request.get('/records/timeline'),
    mockApi.getTimeline
  ),
  getCheckinMap: pick(
    () => request.get('/records/checkin-map'),
    mockApi.getCheckinMap
  ),
  refetchWeather: pick(
    (id) => request.post(`/records/${id}/refetch-weather`),
    () => ({})
  )
}

// ---------------- 数据分析 ----------------

export const analysisApi = {
  getSummary: pick(
    () => request.get('/analysis/summary'),
    mockApi.getSummary
  ),
  getCloudTrend: pick(
    (granularity = 'month') => request.get('/analysis/cloud-trend', { params: { granularity } }),
    mockApi.getCloudTrend
  ),
  getWeatherPie: pick(
    () => request.get('/analysis/weather-pie'),
    mockApi.getWeatherPie
  ),
  getMonthlyHeatmap: pick(
    () => request.get('/analysis/monthly-heatmap'),
    mockApi.getMonthlyHeatmap
  ),
  getScatter: pick(
    () => request.get('/records/scatter'),
    mockApi.getScatter
  ),
  getBestDays: pick(
    (limit = 10) => request.get('/analysis/best-days', { params: { limit } }),
    mockApi.getBestDays
  ),
  getAnnualReport: pick(
    (year) => request.get('/analysis/annual-report', { params: year ? { year } : {} }),
    mockApi.getAnnualReport
  )
}

// ---------------- 拍摄点 ----------------

export const pointApi = {
  getPoints: pick(
    () => request.get('/points'),
    mockApi.getPoints
  ),
  createPoint: pick(
    (data) => request.post('/points', data),
    () => ({})
  ),
  deletePoint: pick(
    (id) => request.delete(`/points/${id}`),
    () => ({})
  )
}

// ---------------- 天空广场（公开流） ----------------

export const squareApi = {
  getSquare: pick(
    (params) => request.get('/records/square', { params }),
    mockApi.getSquare
  ),
  getFeatured: pick(
    () => request.get('/records/featured'),
    mockApi.getFeatured
  )
}

// ---------------- 知识库 ----------------

export const knowledgeApi = {
  getKnowledge: pick(
    () => request.get('/knowledge'),
    mockApi.getKnowledge
  )
}

// ---------------- AI 助手 / 气象 ----------------

export const aiApi = {
  getStatus: pick(
    () => request.get('/ai/status'),
    () => ({ available: false, engine: '规则引擎' })
  ),
  getSunsetForecast: pick(
    (params) => request.get('/weather/forecast', { params }),
    mockApi.getSunsetForecast
  ),
  chat: pick(
    // 页面传字符串即可；BFF 约定请求体为 { question, context? }
    (payload) => request.post('/ai/chat', typeof payload === 'string' ? { question: payload } : payload),
    mockApi.chat
  ),
  generateCaption: pick(
    (data) => request.post('/ai/caption', data),
    mockApi.generateCaption
  )
}

export const weatherApi = {
  geocode: (city) => request.get('/weather/geocode', { params: { city } }),
  archive: (params) => request.get('/weather/archive', { params }),
  forecast: (params) => request.get('/weather/forecast', { params }),
  sunsetScore: (params) => request.get('/weather/sunset-score', { params })
}

export { USE_MOCK }
