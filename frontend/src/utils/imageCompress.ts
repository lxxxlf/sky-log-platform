/**
 * T07 · 主线程图片压缩封装 + 上传队列
 *
 * - Web Worker + OffscreenCanvas 压缩，主线程零长任务
 * - 队列并发 3，失败重试 2 次（指数退避 300/600ms），支持取消
 * - 上传失败返回明确文案，超配额由后端返回 4xx
 */
import type { CompressRequest, CompressResponse } from '../workers/imageCompress.worker'

export interface CompressedImage {
  main: Blob
  thumb: Blob
  width: number
  height: number
}

export interface UploadTask {
  file: File
  meta: Record<string, unknown>
  onProgress?: (phase: 'compressing' | 'uploading' | 'done' | 'error', info?: string) => void
}

export interface UploadResult {
  ok: boolean
  error?: string
  recordId?: number
}

/** 读取 JPEG EXIF 的 Orientation（1-8），无 EXIF 默认 1 */
export async function readOrientation(file: File): Promise<number> {
  if (!/jpe?g/i.test(file.type || file.name)) return 1
  try {
    const buf = await file.slice(0, 128 * 1024).arrayBuffer()
    const view = new DataView(buf)
    if (view.byteLength < 4 || view.getUint16(0, false) !== 0xffd8) return 1
    let off = 2
    while (off + 4 < view.byteLength) {
      const marker = view.getUint16(off, false)
      if (marker === 0xffda || marker === 0xffd9) break
      const len = view.getUint16(off + 2, false)
      if (marker === 0xffe1 && view.getUint32(off + 4, false) === 0x45786966) {
        const tiff = off + 10
        const little = view.getUint16(tiff, false) === 0x4949
        if (view.getUint16(tiff + 2, little) !== 42) return 1
        const u16 = (p: number) => view.getUint16(p, little)
        const u32 = (p: number) => view.getUint32(p, little)
        const ifd0 = tiff + u32(tiff + 4)
        const count = ifd0 + 2 <= view.byteLength ? u16(ifd0) : 0
        for (let i = 0; i < count; i++) {
          const p = ifd0 + 2 + i * 12
          if (p + 12 > view.byteLength) break
          if (u16(p) === 0x0112) return u16(p + 8) || 1
        }
      }
      if (len < 2) break
      off += 2 + len
    }
  } catch {
    // 解析失败按正常方向处理
  }
  return 1
}

/** 在 Worker 中压缩图片，主线程无阻塞 */
export async function compressImage(file: File): Promise<CompressedImage> {
  const orientation = await readOrientation(file)
  const bitmap = await createImageBitmap(file)
  const worker = new Worker(new URL('../workers/imageCompress.worker.ts', import.meta.url), { type: 'module' })
  try {
    return await new Promise<CompressedImage>((resolve, reject) => {
      worker.onmessage = (e: MessageEvent<CompressResponse>) => {
        const r = e.data
        if (!r.ok) { reject(new Error(r.error || '压缩失败')); return }
        resolve({ main: r.main!, thumb: r.thumb!, width: r.width!, height: r.height! })
      }
      worker.onerror = (e) => reject(new Error(e.message || '压缩 Worker 异常'))
      const req: CompressRequest = {
        id: Date.now(), bitmap, orientation,
        maxEdge: 2048, quality: 0.82, thumbEdge: 400, thumbQuality: 0.72,
      }
      worker.postMessage(req, [bitmap])
    })
  } finally {
    worker.terminate()
  }
}

/** 可取消的上传队列：并发 3、失败重试 2 次（指数退避） */
export class UploadQueue {
  private controllers = new Map<number, AbortController>()
  private cancelled = false
  private concurrency: number
  private retries: number

  constructor(concurrency = 3, retries = 2) {
    this.concurrency = concurrency
    this.retries = retries
  }

  cancel() {
    this.cancelled = true
    this.controllers.forEach((c) => c.abort())
    this.controllers.clear()
  }

  async run(tasks: UploadTask[], uploader: (t: UploadTask, main: Blob, signal: AbortSignal) => Promise<UploadResult>): Promise<UploadResult[]> {
    const results: UploadResult[] = new Array(tasks.length)
    let idx = 0
    const workers = Array.from({ length: Math.min(this.concurrency, tasks.length) }, async () => {
      while (idx < tasks.length && !this.cancelled) {
        const i = idx++
        const task = tasks[i]
        try {
          task.onProgress?.('compressing')
          const compressed = await compressImage(task.file)
          let lastErr = ''
          for (let attempt = 0; attempt <= this.retries; attempt++) {
            if (this.cancelled) throw new DOMException('已取消', 'AbortError')
            const controller = new AbortController()
            this.controllers.set(i, controller)
            try {
              task.onProgress?.('uploading')
              const r = await uploader(task, compressed.main, controller.signal)
              if (!r.ok) throw new Error(r.error || '上传失败')
              results[i] = r
              task.onProgress?.('done')
              break
            } catch (err) {
              if (controller.signal.aborted) throw err
              lastErr = err instanceof Error ? err.message : String(err)
              if (attempt < this.retries) await new Promise((r) => setTimeout(r, 300 * 2 ** attempt))
            } finally {
              this.controllers.delete(i)
            }
          }
          if (!results[i]) throw new Error(lastErr || '上传失败')
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err)
          results[i] = { ok: false, error: this.cancelled ? '已取消' : msg }
          task.onProgress?.('error', results[i].error)
        }
      }
    })
    await Promise.all(workers)
    return results
  }
}
