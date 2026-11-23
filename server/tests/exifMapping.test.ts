import { describe, it, expect } from 'vitest'
import {
  EXIF_TAGS, TYPE_SIZE, dmsToDecimal, formatShutter, formatAperture, normalizeExifDate,
} from '../../frontend/src/utils/exifMapping'

describe('EXIF 字段映射（T07/T12）', () => {
  it('TAG 常量覆盖全部必需字段', () => {
    expect(EXIF_TAGS.APERTURE).toBe(0x829d)
    expect(EXIF_TAGS.SHUTTER).toBe(0x829a)
    expect(EXIF_TAGS.ISO).toBe(0x8827)
    expect(EXIF_TAGS.ORIENTATION).toBe(0x0112)
    expect(EXIF_TAGS.GPS_LAT).toBe(0x0002)
    expect(EXIF_TAGS.GPS_LNG).toBe(0x0004)
  })

  it('TYPE_SIZE 覆盖 RATIONAL/ASCII/SHORT/LONG', () => {
    expect(TYPE_SIZE[2]).toBe(1)   // ASCII
    expect(TYPE_SIZE[3]).toBe(2)   // SHORT
    expect(TYPE_SIZE[4]).toBe(4)   // LONG
    expect(TYPE_SIZE[5]).toBe(8)   // RATIONAL
  })

  it('GPS 度分秒→十进制（北京 39°54′22″N）', () => {
    expect(dmsToDecimal([39, 54, 22], 'N')).toBeCloseTo(39.90611, 4)
  })

  it('GPS 南纬/西经取负', () => {
    expect(dmsToDecimal([33, 51, 0], 'S')).toBeLessThan(0)
    expect(dmsToDecimal([118, 15, 0], 'W')).toBeLessThan(0)
  })

  it('快门 RATIONAL → 1/n 格式', () => {
    expect(formatShutter(1, 250)).toBe('1/250')
    expect(formatShutter(2, 5)).toBe('2/5')
    expect(formatShutter(0, 250)).toBeNull()
  })

  it('光圈 RATIONAL → 数值保留 1 位', () => {
    expect(formatAperture(56, 10)).toBe(5.6)
    expect(formatAperture(28, 10)).toBe(2.8)
    expect(formatAperture(28, 0)).toBeNull()
  })

  it('EXIF 日期冒号→横杠（含容错）', () => {
    expect(normalizeExifDate('2024:07:15 18:32:10')).toBe('2024-07-15 18:32:10')
    expect(normalizeExifDate('2024-07-15 18:32:10')).toBe('2024-07-15 18:32:10')
    expect(normalizeExifDate(null)).toBe('')
    expect(normalizeExifDate('garbage')).toBe('')
  })
})
