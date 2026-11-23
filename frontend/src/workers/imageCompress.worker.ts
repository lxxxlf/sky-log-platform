/// <reference lib="webworker" />
/**
 * T07 · 图片压缩 Worker
 *
 * 在 Worker 线程用 OffscreenCanvas 完成压缩，主线程零阻塞：
 * - 读取 Orientation 并预旋转（手机竖拍不歪）
 * - 主图长边 ≤2048、WebP 0.82
 * - 缩略图长边 ≤400、WebP 0.72
 *
 * 消息协议见 imageCompress.ts。
 */

import { qualityLadder } from '../utils/compressBudget'

export interface CompressRequest {
  id: number
  bitmap: ImageBitmap
  orientation: number
  maxEdge: number
  quality: number
  thumbEdge: number
  thumbQuality: number
}

export interface CompressResponse {
  id: number
  ok: boolean
  main?: Blob
  thumb?: Blob
  width?: number
  height?: number
  error?: string
}

const ctx: DedicatedWorkerGlobalScope = self as unknown as DedicatedWorkerGlobalScope

ctx.onmessage = async (e: MessageEvent<CompressRequest>) => {
  const { id, bitmap, orientation, maxEdge, quality, thumbEdge, thumbQuality } = e.data
  try {
    const { image: rotated, swapped } = applyOrientation(bitmap, orientation)
    const mainDim = fit(rotated.width, rotated.height, maxEdge)
    // 主图自适应质量：优先 0.82，超 600KB 时逐级降质，保证门禁
    const main = await renderWithBudget(rotated, mainDim.w, mainDim.h, quality, 600 * 1024)

    const thumbDim = fit(rotated.width, rotated.height, thumbEdge)
    const thumb = await renderWithBudget(rotated, thumbDim.w, thumbDim.h, thumbQuality, 40 * 1024)

    const res: CompressResponse = {
      id, ok: true, main, thumb,
      width: swapped ? mainDim.h : mainDim.w,
      height: swapped ? mainDim.w : mainDim.h,
    }
    ctx.postMessage(res, [main, thumb])
  } catch (err) {
    const res: CompressResponse = { id, ok: false, error: err instanceof Error ? err.message : String(err) }
    ctx.postMessage(res)
  } finally {
    bitmap.close()
  }
}

/** 按 EXIF Orientation 用 canvas 变换预旋转（1-8） */
function applyOrientation(bitmap: ImageBitmap, orientation: number): { image: ImageBitmap | OffscreenCanvas; swapped: boolean } {
  if (!orientation || orientation === 1) return { image: bitmap, swapped: false }
  const swapped = orientation >= 5 && orientation <= 8
  const canvas = new OffscreenCanvas(swapped ? bitmap.height : bitmap.width, swapped ? bitmap.width : bitmap.height)
  const c = canvas.getContext('2d')!
  const w = bitmap.width, h = bitmap.height
  // 标准 EXIF 变换矩阵（来源：exif-js 的 canvas 定向处理）
  switch (orientation) {
    case 2: c.transform(-1, 0, 0, 1, w, 0); break
    case 3: c.transform(-1, 0, 0, -1, w, h); break
    case 4: c.transform(1, 0, 0, -1, 0, h); break
    case 5: c.transform(0, 1, 1, 0, 0, 0); break
    case 6: c.transform(0, 1, -1, 0, h, 0); break
    case 7: c.transform(0, -1, -1, 0, h, w); break
    case 8: c.transform(0, -1, 1, 0, 0, w); break
    default: break
  }
  c.drawImage(bitmap, 0, 0)
  return { image: canvas, swapped }
}

/** 等比例缩放，长边不超过 maxEdge */
function fit(w: number, h: number, maxEdge: number) {
  if (w <= maxEdge && h <= maxEdge) return { w, h }
  const scale = maxEdge / Math.max(w, h)
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) }
}

/** 离屏渲染为 WebP Blob */
function render(src: CanvasImageSource, w: number, h: number, quality: number): Promise<Blob> {
  const canvas = new OffscreenCanvas(w, h)
  const c = canvas.getContext('2d')!
  c.imageSmoothingEnabled = true
  c.imageSmoothingQuality = 'high'
  c.drawImage(src, 0, 0, w, h)
  return canvas.convertToBlob({ type: 'image/webp', quality })
}

/** 自适应质量：超预算时按质量阶梯降质，保证体积门禁 */
async function renderWithBudget(src: CanvasImageSource, w: number, h: number, quality: number, budget: number): Promise<Blob> {
  let last: Blob = await render(src, w, h, quality)
  for (const q of qualityLadder(quality)) {
    if (last.size <= budget) return last
    const b = await render(src, w, h, q)
    if (b.size < last.size) last = b
  }
  return last
}

export {}
