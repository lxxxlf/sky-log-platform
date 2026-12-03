/**
 * T06 · LQIP（低质量图片占位）URL 推导。
 *
 * 演示数据主图为 /demo/sky-NN.webp，同目录存在 sky-NN.thumb.webp（400px 缩略图），
 * 直接复用它作为 LQIP，无需额外生成。用户上传图走 /uploads/**，无缩略图，返回空串。
 */
export function lqipUrl(imageUrl: string): string {
  if (!imageUrl) return ''
  // 匹配 /demo/sky-NN.webp → /demo/sky-NN.thumb.webp（兼容 BASE_URL 子路径）
  const m = imageUrl.match(/(.*\/demo\/sky-\d+)\.webp(?:\?.*)?$/)
  if (m) return `${m[1]}.thumb.webp`
  return ''
}

/** T13：相册列表缩略图 URL（接口未新增 thumbUrl 字段，沿用同目录 400px 图）。 */
export function thumbUrlOf(imageUrl: string): string {
  if (!imageUrl) return ''
  return lqipUrl(imageUrl) || imageUrl
}
