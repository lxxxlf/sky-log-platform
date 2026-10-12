import axios from 'axios'
import { ElMessage } from 'element-plus'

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
  if (Array.isArray(data)) {
    // 数组同样补一个 data 自引用，支持 res.data.slice(...) 的写法
    data.data = data
    return data
  }
  data.data = data
  return data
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
