/**
 * SSE 客户端：EventSource 不支持 POST，故用 fetch + ReadableStream 自写解析。
 * 只走同源 /api，前端不接触任何第三方域名与密钥。
 */

export interface ForecastPayload {
  date: string
  lat: number
  lng: number
  factors: Record<string, number>
}

export interface SseMetaEvent {
  engine: 'ai' | 'rule'
  model?: string
  traceId: string
  reason?: 'timeout' | 'unconfigured' | 'error'
}

export interface SseDoneEvent {
  score: number
  factors: Record<string, number>
  usage: { prompt: number; completion: number }
}

export interface ForecastCallbacks {
  onMeta?: (meta: SseMetaEvent) => void
  onDelta?: (text: string) => void
  onDone?: (done: SseDoneEvent) => void
  onError?: (message: string) => void
  signal?: AbortSignal
}

/** 发起晚霞预测流式请求 */
export async function streamSunsetForecast(
  payload: ForecastPayload,
  callbacks: ForecastCallbacks,
): Promise<void> {
  const res = await fetch('/api/ai/sunset-forecast', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: callbacks.signal,
  })

  if (res.status === 401) {
    if (!location.pathname.startsWith('/login')) location.href = '/login'
    callbacks.onError?.('未登录')
    return
  }
  if (!res.ok || !res.body) {
    callbacks.onError?.(`请求失败 (${res.status})`)
    return
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    const parts = buffer.split('\n\n')
    buffer = parts.pop() ?? ''
    for (const part of parts) {
      parseEvent(part, callbacks)
    }
  }
  // 处理尾部残留
  if (buffer.trim()) parseEvent(buffer, callbacks)
}

function parseEvent(part: string, callbacks: ForecastCallbacks): void {
  let event = 'message'
  const dataLines: string[] = []
  for (const line of part.split('\n')) {
    const trimmed = line.trim()
    if (trimmed.startsWith('event:')) {
      event = trimmed.slice(6).trim()
    } else if (trimmed.startsWith('data:')) {
      dataLines.push(trimmed.slice(5).trim())
    }
  }
  if (dataLines.length === 0) return
  const raw = dataLines.join('\n')
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return
  }

  switch (event) {
    case 'meta': {
      const m = parsed as Partial<SseMetaEvent>
      if (m.engine === 'ai' || m.engine === 'rule') {
        callbacks.onMeta?.(m as SseMetaEvent)
      }
      break
    }
    case 'delta': {
      const d = parsed as Partial<{ text: string }>
      if (typeof d.text === 'string') callbacks.onDelta?.(d.text)
      break
    }
    case 'done': {
      callbacks.onDone?.(parsed as SseDoneEvent)
      break
    }
    default:
      break
  }
}
