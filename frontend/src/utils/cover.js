/**
 * 记录封面兜底
 *
 * 背景：演示数据的 imageUrl 指向 `/demo/sky-N.svg`，但仓库里并没有这些
 * 静态文件，列表、广场、详情页的图片会全部裂开。
 *
 * 方案取舍：不在后端生成内联 SVG data URI塞进数据库。base64 编码后单条约
 * 800 字符，列表接口一次返回几十条就是几十 KB 的图片数据，纯粹浪费带宽，
 * 还得把 image_url 字段从 VARCHAR(255) 放宽到 1024。
 *
 * 改为在前端按需生成：色调用已有的 skyImage.js，配色由出片指数决定，
 * 既不占数据库也不占网络带宽，且离线可用（纯 SVG，不请求任何外部地址）。
 *
 * 真实用户上传的照片存的是 /uploads/**，原样使用，不走这里。
 */
import { skyImage } from './skyImage'

/** 判断图片地址是否失效，需要用占位图兜底 */
function isBroken(url) {
  if (!url) return true
  const u = String(url)
  // T02：真实演示图位于 public/demo/sky-NN.webp，构建时会复制到站点根目录，有效。
  // 只有旧的 /demo/*.svg 才是仓库中并不存在的死链。
  if (/\/demo\/sky-\d+\.webp$/.test(u)) return false
  if (u.startsWith('/demo/') || u.startsWith('demo/')) return true
  // 明显的空字符串
  return u.trim() === ''
}

/**
 * 返回可用的封面地址，失效时生成占位图
 *
 * @param {string} url 后端返回的 imageUrl
 * @param {number|string} seed 记录 id，用作随机种子保证同一记录图形稳定
 * @param {number} score 出片指数 0~100，决定配色档位
 * @returns {string} 可直接用于 img src 的地址
 */
export function ensureCover(url, seed, score) {
  if (!isBroken(url)) {
    const u = String(url)
    // T02 演示图：用 base 拼相对路径，兼容 GitHub Pages 子路径部署
    const m = u.match(/\/demo\/(sky-\d+\.webp)$/)
    if (m) return `${import.meta.env.BASE_URL}demo/${m[1]}`
    return url
  }
  const s = Number(score)
  const valid = Number.isFinite(s) ? s : 60
  const n = Number(seed)
  const s0 = Number.isFinite(n) ? n : 1
  return skyImage(s0, valid)
}
