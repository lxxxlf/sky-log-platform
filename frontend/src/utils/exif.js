/**
 * 轻量 EXIF 解析（零依赖）
 *
 * 只做一件事：从 JPEG 文件中读出拍摄时间与器材信息。
 * 没有引入 exifr 之类的库，是因为课程项目需要保持依赖精简，
 * 而 EXIF 的 IFD0/Exif 子块遍历逻辑并不复杂。
 *
 * 参考规范：Exif 2.3 (JEITA CP-3451)
 * - APP1 段中以 "Exif\0\0" 开头，后接 TIFF 头
 * - TIFF 头第 1 个字节为字节序（II=小端，MM=大端）
 */

/** EXIF 字段号 → 可读名称（只列出本项目用得到的） */
const TAG_NAMES = {
  0x010f: 'Make',
  0x0110: 'Model',
  0x9003: 'DateTimeOriginal',
  0x9004: 'DateTimeDigitized',
  0x0132: 'DateTime'
}

/** TIFF 字段类型 -> 字节数 */
const TYPE_SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 }

/**
 * 读取一段 EXIF 信息
 * @param {File|Blob} file 浏览器选择的图片文件
 * @returns {Promise<{dateTime:string|null, make:string|null, model:string|null, width:number|null, height:number|null}>}
 */
export async function readExif(file) {
  const empty = { dateTime: null, make: null, model: null, width: null, height: null }
  try {
    // EXIF 只存在于 JPEG 中，PNG/WebP 等格式直接跳过
    if (!file || !/jpe?g$/i.test(file.type || file.name || '')) return empty

    // 只读文件头部 256KB，绝大多数消费级照片的 EXIF 都在其中
    const head = await sliceFile(file, 0, 256 * 1024)
    const view = new DataView(head)
    if (view.byteLength < 4) return empty

    // 校验 SOI 标记 0xFFD8
    if (view.getUint16(0, false) !== 0xffd8) return empty

    const tiffStart = findApp1(view)
    if (tiffStart < 0) return empty

    const result = parseTiff(view, tiffStart)
    return {
      dateTime: result.DateTimeOriginal || result.DateTimeDigitized || result.DateTime || null,
      make: result.Make || null,
      model: result.Model || null,
      width: result.ImageWidth || null,
      height: result.ImageHeight || null
    }
  } catch (e) {
    // EXIF 解析属于「锦上添花」，失败绝不能阻断上传流程
    console.warn('EXIF 解析失败，将由用户手动填写拍摄时间', e)
    return empty
  }
}

/** 读取文件的指定字节区间 */
function sliceFile(file, start, end) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(file.slice(start, end))
  })
}

/** 逐段扫描 JPEG，找到 APP1(Exif) 段中 TIFF 头的起始偏移 */
function findApp1(view) {
  let offset = 2 // 跳过 SOI
  while (offset + 4 < view.byteLength) {
    const marker = view.getUint16(offset, false)
    // 填充字节
    if (marker === 0xffff) {
      offset += 1
      continue
    }
    // 到达图像数据，EXIF 在此之前必然已找到
    if (marker === 0xffda || marker === 0xffd9) return -1

    const length = view.getUint16(offset + 2, false)
    // APP1 段标记 0xFFE1
    if (marker === 0xffe1) {
      // 校验 "Exif\0\0" 魔数
      if (
        view.getUint32(offset + 4, false) === 0x45786966 &&
        view.getUint16(offset + 8, false) === 0x0000
      ) {
        return offset + 10
      }
    }
    if (length < 2) return -1
    offset += 2 + length
  }
  return -1
}

/** 解析 TIFF 头之后的 IFD 结构 */
function parseTiff(view, start) {
  const byteOrder = view.getUint16(start, false)
  // II = 小端(IIntel)，MM = 大端(Motorola)
  const little = byteOrder === 0x4949
  if (!little && byteOrder !== 0x4d4d) return {}

  const u16 = (p) => view.getUint16(p, little)
  const u32 = (p) => view.getUint32(p, little)

  // 校验 TIFF 魔数 42，确认不是损坏数据
  if (u16(start + 2) !== 42) return {}

  const ifd0Offset = u32(start + 4)
  const fields = {}

  // 遍历 IFD0，随后跳到 Exif 子块（IFD0 的 0x8769 标签指向）
  let exifIfdOffset = null
  let nextIfdOffset = readIfd(start + ifd0Offset, (tag, value) => {
    if (tag === 0x8769) exifIfdOffset = value
    else captureField(fields, tag, value)
  })

  // IFD0 里的 next 指针通常为 0；保险起见继续追一层
  while (nextIfdOffset) {
    nextIfdOffset = readIfd(start + nextIfdOffset, (tag, value) => {
      if (tag === 0x8769) exifIfdOffset = value
      else captureField(fields, tag, value)
    })
  }

  if (exifIfdOffset) {
    readIfd(start + exifIfdOffset, (tag, value) => captureField(fields, tag, value))
  }

  function readIfd(ifdStart, onField) {
    if (ifdStart + 2 > view.byteLength) return 0
    const count = u16(ifdStart)
    let p = ifdStart + 2
    for (let i = 0; i < count; i++, p += 12) {
      if (p + 12 > view.byteLength) break
      const tag = u16(p)
      const type = u16(p + 2)
      const num = u32(p + 4)
      const size = (TYPE_SIZE[type] || 0) * num
      // 值超过 4 字节时，字段区存的是偏移量
      const valueOffset = size > 4 ? start + u32(p + 8) : p + 8
      onField(tag, { type, num, offset: valueOffset })
    }
    // 末尾 4 字节是下一个 IFD 的偏移
    return p + 4 <= view.byteLength ? u32(p) : 0
  }

  function captureField(target, tag, { type, num, offset }) {
    if (TAG_NAMES[tag] && target[TAG_NAMES[tag]] === undefined) {
      const text = readAscii(view, offset, num)
      if (text) target[TAG_NAMES[tag]] = text
    }
    // 图像尺寸：IFD0 的 0x0100(width) / 0x0101(height)
    if (tag === 0x0100 || tag === 0x0101) {
      const v = type === 3 ? view.getUint16(offset, false) : view.getUint32(offset, false)
      target[tag === 0x0100 ? 'ImageWidth' : 'ImageHeight'] = v
    }
  }

  return fields
}

/** 读取 ASCII 型字段值，EXIF 字符串以 \0 结尾 */
function readAscii(view, offset, num) {
  if (offset < 0 || offset >= view.byteLength) return ''
  let end = offset
  const limit = Math.min(offset + num, view.byteLength)
  while (end < limit && view.getUint8(end) !== 0) end++
  let s = ''
  for (let i = offset; i < end; i++) s += String.fromCharCode(view.getUint8(i))
  return s.trim()
}

/**
 * 把 EXIF 的 "2024:07:15 18:32:10" 转成 input 用的 "2024-07-15 18:32:10"
 * EXIF 的日期分隔符是冒号，直接给 el-date-picker 会解析失败
 */
export function normalizeExifDate(exifDate) {
  if (!exifDate) return ''
  const m = exifDate.match(/^(\d{4})[:\-](\d{2})[:\-](\d{2})[ T](\d{2}):(\d{2}):(\d{2})/)
  if (!m) return ''
  const [, y, mo, d, h, mi, s] = m
  return `${y}-${mo}-${d} ${h}:${mi}:${s}`
}
