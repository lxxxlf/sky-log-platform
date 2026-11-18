import { config } from '../config.js'
import { Errors } from '../http/errors.js'
import type { GeocodeVO } from '../types.js'

interface RegeoResponse {
  status: string
  regeocode?: {
    addressComponent?: {
      province?: string
      city?: string
      district?: string
    }
    formatted_address?: string
  }
}

/** 逆地理编码：经纬度 → 省市区。Key 只在服务端读取。 */
export async function reverseGeocode(lat: number, lng: number): Promise<GeocodeVO> {
  if (!config.mapAvailable || !config.AMAP_WEB_KEY) {
    throw Errors.mapUnavailable()
  }

  const url = new URL('https://restapi.amap.com/v3/geocode/regeo')
  url.searchParams.set('key', config.AMAP_WEB_KEY)
  url.searchParams.set('location', `${lng},${lat}`) // 高德要求 经度,纬度

  const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw Errors.internal()
  const parsed: unknown = await res.json()
  if (typeof parsed !== 'object' || parsed === null) throw Errors.internal()
  const body = parsed as RegeoResponse
  if (body.status !== '1' || !body.regeocode) throw Errors.internal()

  const comp = body.regeocode.addressComponent ?? {}
  // 直辖市的 city 可能为空，用 province 兜底（只返回 4 个字段，不透传上游）
  return {
    province: comp.province ?? '',
    city: comp.city || comp.province || '',
    district: comp.district ?? '',
    formattedAddress: body.regeocode.formatted_address ?? '',
  }
}
