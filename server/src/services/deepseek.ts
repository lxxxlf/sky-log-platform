import { config } from '../config.js'
import { Errors } from '../http/errors.js'

type ChatMessage = {
  role: 'system' | 'user' | 'assistant'
  content: string
}

interface StreamChunk {
  choices?: Array<{ delta?: { content?: string } }>
  usage?: { prompt_tokens?: number; completion_tokens?: number }
}

/**
 * 流式对话：逐块 yield 文本。
 * 无 Key / AI_ENABLED=false 时抛 AppError('AI_UNAVAILABLE')，由路由降级。
 * signal 中止时 fetch 抛 AbortError，由调用方捕获。
 */
export async function* streamChat(
  messages: ChatMessage[],
  signal: AbortSignal,
): AsyncGenerator<string> {
  if (!config.aiAvailable || !config.DEEPSEEK_API_KEY) {
    throw Errors.aiUnavailable()
  }

  const res = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: config.DEEPSEEK_MODEL,
      messages,
      stream: true,
    }),
  })

  if (!res.ok || !res.body) {
    throw new Error(`DeepSeek 上游错误: HTTP ${res.status}`)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''

      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed.startsWith('data:')) continue
        const payload = trimmed.slice(5).trim()
        if (payload === '[DONE]') return
        try {
          const parsed: unknown = JSON.parse(payload)
          if (typeof parsed !== 'object' || parsed === null) continue
          const chunk = parsed as StreamChunk
          const text = chunk.choices?.[0]?.delta?.content
          if (typeof text === 'string' && text.length > 0) yield text
        } catch {
          // 半包/非 JSON 行忽略，等后续缓冲拼齐
        }
      }
    }
  } finally {
    reader.releaseLock()
  }
}

/** 从最后一块 usage 提取 token 统计（占位：当前流未显式回传，返回 0） */
export function emptyUsage(): { prompt: number; completion: number } {
  return { prompt: 0, completion: 0 }
}
