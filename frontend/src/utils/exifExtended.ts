/**
 * T07 · EXIF 扩展字段解析（光圈/快门/ISO/GPS）
 *
 * 与现有 exif.js 并存：现有文件只解析时间/机型/尺寸，本模块补充
 * 拍摄参数与 GPS，供上传表单"一键带入"与年度报表溯源。
 * 同样零依赖，直接解析 APP1/TIFF IFD。
 */

export interface ExifExtended {
  aperture: number | null   // FNumber
  shutter: string | null    // ExposureTime，形如 "1/250"
  iso: number | null        // ISOSpeedRatings
  gpsLat: number | null
  gpsLng: number | null
  orientation: number | null
}

const EMPTY: ExifExtended = {
  aperture: null, shutter: null, iso: null,
  gpsLat: null, gpsLng: null, orientation: null,
}

import { dmsToDecimal, formatShutter, formatAperture, TYPE_SIZE } from './exifMapping'

export { dmsToDecimal, formatShutter, formatAperture, normalizeExifDate } from './exifMapping'

/** 读取扩展 EXIF；非 JPEG 或损坏文件返回全 null，不抛错 */
export async function readExifExtended(file: File): Promise<ExifExtended> {
  if (!/jpe?g/i.test(file.type || file.name)) return { ...EMPTY }
  try {
    const view = new DataView(await file.slice(0, 256 * 1024).arrayBuffer())
    if (view.byteLength < 4 || view.getUint16(0, false) !== 0xffd8) return { ...EMPTY }
    const tiff = findApp1(view)
    if (tiff < 0) return { ...EMPTY }
    return parse(view, tiff)
  } catch {
    return { ...EMPTY }
  }
}

function findApp1(v: DataView): number {
  let off = 2
  while (off + 4 < v.byteLength) {
    const m = v.getUint16(off, false)
    if (m === 0xffff) { off++; continue }
    if (m === 0xffda || m === 0xffd9) break
    const len = v.getUint16(off + 2, false)
    if (m === 0xffe1 && v.getUint32(off + 4, false) === 0x45786966) return off + 10
    if (len < 2) break
    off += 2 + len
  }
  return -1
}

function parse(v: DataView, tiff: number): ExifExtended {
  const little = v.getUint16(tiff, false) === 0x4949
  if (v.getUint16(tiff + 2, little) !== 42) return { ...EMPTY }
  const u16 = (p: number) => v.getUint16(p, little)
  const u32 = (p: number) => v.getUint32(p, little)
  const out: ExifExtended = { ...EMPTY }

  let exifIfd = 0, gpsIfd = 0
  const ifd0 = tiff + u32(tiff + 4)
  const n0 = ifd0 + 2 <= v.byteLength ? u16(ifd0) : 0
  for (let i = 0; i < n0; i++) {
    const p = ifd0 + 2 + i * 12
    if (p + 12 > v.byteLength) break
    const tag = u16(p)
    if (tag === 0x8769) exifIfd = tiff + u32(p + 8)
    else if (tag === 0x8825) gpsIfd = tiff + u32(p + 8)
    else if (tag === 0x0112) out.orientation = u16(p + 8) || null
  }

  if (exifIfd) {
    const n = exifIfd + 2 <= v.byteLength ? u16(exifIfd) : 0
    for (let i = 0; i < n; i++) {
      const p = exifIfd + 2 + i * 12
      if (p + 12 > v.byteLength) break
      const tag = u16(p), type = u16(p + 2), count = u32(p + 4)
      const size = (TYPE_SIZE[type] || 0) * count
      const vp = size > 4 ? tiff + u32(p + 8) : p + 8
      if (tag === 0x829d) { // FNumber RATIONAL
        out.aperture = formatAperture(v.getUint32(vp, little), v.getUint32(vp + 4, little))
      } else if (tag === 0x829a) { // ExposureTime
        out.shutter = formatShutter(v.getUint32(vp, little), v.getUint32(vp + 4, little))
      } else if (tag === 0x8827) { // ISO
        out.iso = type === 3 ? u16(vp) : u32(vp)
      }
    }
  }

  if (gpsIfd) {
    const n = gpsIfd + 2 <= v.byteLength ? u16(gpsIfd) : 0
    let lat: [number, number, number] | null = null, lng: [number, number, number] | null = null
    let latRef: 'N' | 'S' = 'N', lngRef: 'E' | 'W' = 'E'
    for (let i = 0; i < n; i++) {
      const p = gpsIfd + 2 + i * 12
      if (p + 12 > v.byteLength) break
      const tag = u16(p)
      const size = (TYPE_SIZE[u16(p + 2)] || 0) * u32(p + 4)
      const vp = size > 4 ? tiff + u32(p + 8) : p + 8
      if (tag === 0x0001) latRef = String.fromCharCode(v.getUint8(vp)) === 'S' ? 'S' : 'N'
      else if (tag === 0x0003) lngRef = String.fromCharCode(v.getUint8(vp)) === 'W' ? 'W' : 'E'
      else if (tag === 0x0002) lat = dmsTriplet(v, vp, little)
      else if (tag === 0x0004) lng = dmsTriplet(v, vp, little)
    }
    if (lat) out.gpsLat = dmsToDecimal(lat, latRef)
    if (lng) out.gpsLng = dmsToDecimal(lng, lngRef)
  }
  return out
}

/** GPS RATIONAL 三元组（度/分/秒） */
function dmsTriplet(v: DataView, p: number, little: boolean): [number, number, number] | null {
  if (p + 24 > v.byteLength) return null
  const r = (i: number) => {
    const num = v.getUint32(p + i * 8, little), den = v.getUint32(p + i * 8 + 4, little)
    return den ? num / den : 0
  }
  return [r(0), r(1), r(2)]
}
