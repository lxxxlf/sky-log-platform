/**
 * T07/T12 · EXIF 字段映射纯函数（可单测）
 *
 * 把 TIFF TAG / GPS 换算等纯逻辑从 IO 解析中分离，便于 vitest 覆盖。
 * 本模块零浏览器依赖，可在 Node 环境直接运行。
 */

/** EXIF TAG → 字段名（本项目关注的子集） */
export const EXIF_TAGS = {
  MAKE: 0x010f, MODEL: 0x0110, ORIENTATION: 0x0112,
  IMAGE_WIDTH: 0x0100, IMAGE_HEIGHT: 0x0101,
  DATE_TIME_ORIGINAL: 0x9003, DATE_TIME_DIGITIZED: 0x9004, DATE_TIME: 0x0132,
  EXIF_IFD: 0x8769, GPS_IFD: 0x8825,
  APERTURE: 0x829d, SHUTTER: 0x829a, ISO: 0x8827,
  GPS_LAT_REF: 0x0001, GPS_LAT: 0x0002, GPS_LNG_REF: 0x0003, GPS_LNG: 0x0004,
} as const

/** TIFF 字段类型 → 字节数 */
export const TYPE_SIZE: Record<number, number> = {
  1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8,
}

/** RATIONAL 三元组（度/分/秒）→ 十进制度数 */
export function dmsToDecimal(values: [number, number, number], ref: 'N' | 'S' | 'E' | 'W'): number {
  const decimal = values[0] + values[1] / 60 + values[2] / 3600
  const sign = ref === 'S' || ref === 'W' ? -1 : 1
  return Math.round(decimal * sign * 1e6) / 1e6
}

/** ExposureTime RATIONAL → 可读快门字符串 */
export function formatShutter(num: number, den: number): string | null {
  if (!num || !den) return null
  return den % num === 0 ? `1/${den / num}` : `${num}/${den}`
}

/** EXIF 日期 "2024:07:15 18:32:10" → input 用 "2024-07-15 18:32:10" */
export function normalizeExifDate(exifDate: string | null | undefined): string {
  if (!exifDate) return ''
  const m = exifDate.match(/^(\d{4})[:\-](\d{2})[:\-](\d{2})[ T](\d{2}):(\d{2}):(\d{2})/)
  if (!m) return ''
  const [, y, mo, d, h, mi, s] = m
  return `${y}-${mo}-${d} ${h}:${mi}:${s}`
}

/** 光圈 FNumber RATIONAL → 数值（保留 1 位小数） */
export function formatAperture(num: number, den: number): number | null {
  if (!den) return null
  return Math.round((num / den) * 10) / 10
}
