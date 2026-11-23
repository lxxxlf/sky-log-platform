import { afterEach, describe, expect, it, vi } from 'vitest'

// 测试专用配置：模拟「已配置 Key」，使 DeepSeek 分支可离线验证（不发起真实网络请求）
vi.mock('../src/config.js', () => ({
  config: {
    aiAvailable: true,
    DEEPSEEK_API_KEY: 'unit-test-only',
    DEEPSEEK_MODEL: 'deepseek-chat',
  },
}))

import { answerChat, ruleAnswer } from '../src/services/chat'

describe('智能助手问答（A 项）', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('上游正常返回时 engine=deepseek 且 fallback=false', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: '今晚适合拍晚霞' } }] }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await answerChat({ question: '今天适合拍晚霞吗' })
    expect(result).toEqual({ answer: '今晚适合拍晚霞', engine: 'deepseek', fallback: false })
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('上游异常时仍有答案，engine=rule 且 fallback=true', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')))

    const result = await answerChat({ question: '火烧云怎么拍' })
    expect(result.engine).toBe('rule')
    expect(result.fallback).toBe(true)
    expect(result.answer).toContain('火烧云')
  })

  it('上游 5 秒无响应时中止并返回规则答案', async () => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: unknown, init?: { signal?: AbortSignal }) =>
        new Promise<never>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')))
        }),
      ),
    )
    const pending = answerChat({ question: '今天适合拍晚霞吗' })
    await vi.advanceTimersByTimeAsync(5000)
    const result = await pending
    vi.useRealTimers()

    expect(result.engine).toBe('rule')
    expect(result.fallback).toBe(true)
    expect(result.answer).toContain('晚霞')
  })

  it('规则答案按关键词命中且不依赖网络', () => {
    expect(ruleAnswer('云量多少')).toContain('总云量')
    expect(ruleAnswer('怎么拍')).toContain('f/8')
    expect(ruleAnswer('随便聊聊')).toContain('晚霞成因')
  })
})
