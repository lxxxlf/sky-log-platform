import axios from 'axios'
import { ElMessage } from 'element-plus'
import { ensureCover } from '@/utils/cover'

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || '/api',
  timeout: 15000
})

http.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('sk_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

/**
 * 后端统一响应是 { code, message, data } 信封。
 * 页面里存在 res.data.list 这类写法，为避免大面积改动，
 * 这里返回一个「自身即 data、且 data 指向自己」的包装对象：
 * res.list 与 res.data.list 都能取到同一份数据。
 */
const withSelfData = (data) => {
  if (data === null || typeof data !== 'object') return data
  fillCovers(data)
  if (Array.isArray(data)) {
    // 数组同样补一个 data 自引用，支持 res.data.slice(...) 的写法
    data.data = data
    return data
  }
  data.data = data
  return data
}

/**
 * 为缺少封面的天空记录补一张本地生成的占位图
 *
 * 演示数据里的imageUrl 曾指向仓库中并不存在的 /demo/*.svg，
 * 导致列表、广场、详情页图片全部裂开。这里统一兜底：
 * 图片为空、或指向已失效的 /demo/ 路径时，按出片指数生成渐变天空图。
 * 真实上传的照片（/uploads/**）保持原样。
 */
function fillCovers(payload) {
  const seen = new Set()
  const walk = (node) => {
    if (Array.isArray(node)) {
      node.forEach(walk)
      return
    }
    if (!node || typeof node !== 'object') return
    // MyBatis-Plus 分页会自引用 data.data，用 Set 防止无限递归
    if (seen.has(node)) return
    seen.add(node)
    if (typeof node.imageUrl === 'string' || node.imageUrl === undefined) {
      const fixed = ensureCover(node.imageUrl, node.id, node.sunsetScore)
      if (fixed !== node.imageUrl) node.imageUrl = fixed
    }
    for (const key of Object.keys(node)) {
      if (key !== 'imageUrl') walk(node[key])
    }
  }
  walk(payload)
}

http.interceptors.response.use(
  (response) => {
    const res = response.data
    if (res && res.code !== undefined) {
      if (res.code !== 200) {
        ElMessage.error(res.message || '请求失败')
        return Promise.reject(new Error(res.message))
      }
      return withSelfData(res.data)
    }
    return withSelfData(res)
  },
  (error) => {
    const msg = error.response?.data?.message || error.message || '网络异常'
    ElMessage.error(msg)
    return Promise.reject(error)
  }
)

export default http
