import { get, ApiError } from './request'

export interface GeocodeResult {
  province: string
  city: string
  district: string
  formattedAddress: string
  /** 无 Key 降级：前端据此隐藏地点字段 */
  fallback?: true
}

/**
 * 逆地理编码：经纬度 → 省市区。
 * Key 只在服务端，前端仅传坐标。无 Key 时后端返回 503 + fallback:true，
 * 这里把它转成正常结果交给调用方，不弹错误提示。
 */
export async function reverseGeocode(lat: number, lng: number): Promise<GeocodeResult> {
  try {
    return await get<GeocodeResult>(`/map/geocode?lat=${lat}&lng=${lng}`)
  } catch (err) {
    if (err instanceof ApiError && err.status === 503) {
      const body = err.data
      if (typeof body === 'object' && body !== null && 'fallback' in body) {
        return body as GeocodeResult
      }
    }
    throw err
  }
}
