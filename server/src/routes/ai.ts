import type { FastifyInstance, FastifyReply } from 'fastify'
import { z } from 'zod'
import { config } from '../config.js'
import { Errors } from '../http/errors.js'
import { requireAuth } from '../plugins/auth.js'
import { answerChat } from '../services/chat.js'
import { emptyUsage, streamChat } from '../services/deepseek.js'
import { evaluateRule } from '../services/sunsetRule.js'
import type { SseDelta, SseDone, SseMeta } from '../types.js'

const ForecastSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  factors: z.record(z.number()).default({}),
})

const ChatSchema = z.object({
  question: z.string().trim().min(1).max(1000),
  context: z.union([z.string().max(2000), z.record(z.unknown())]).optional(),
})

const FIRST_CHUNK_TIMEOUT_MS = 5000
const TOTAL_TIMEOUT_MS = 30000

type ParsedForecast = z.infer<typeof ForecastSchema>

function writeEvent(reply: FastifyReply, event: string, data: unknown): void {
  reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
}

export async function aiRoutes(app: FastifyInstance): Promise<void> {
  // 智能助手问答：公开接口（curl 可直接验证）；无 Key / 超时 / 上游异常均返回规则答案。
  // 响应刻意保持扁平 { answer, engine, fallback }，与前端 request.js 的解包逻辑兼容。
  app.post('/api/ai/chat', async (request, reply) => {
    const parsed = ChatSchema.safeParse(request.body)
    if (!parsed.success) throw Errors.badRequest('问题参数错误')
    const result = await answerChat(parsed.data)
    if (result.fallback) {
      app.log.warn({ traceId: String(request.id) }, 'AI 聊天降级为规则引擎')
    }
    return reply.send(result)
  })

  app.post(
    '/api/ai/sunset-forecast',
    {
      preHandler: requireAuth,
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const parsed = ForecastSchema.safeParse(request.body)
      if (!parsed.success) throw Errors.badRequest('预测参数错误')
      const body: ParsedForecast = parsed.data
      const traceId = String(request.id)

      // Hijack：接管原始响应流，交由 SSE 手写
      reply.hijack()
      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      })

      // 每日预算计数器（内存，重启清零）——成本控制保险丝
      // TODO(T02): 持久化到数据库，跨实例共享
      if (dailyBudgetExceeded()) {
        return finalizeWithRule(reply, body, traceId, 'unconfigured')
      }

      const canUseAi = config.aiAvailable
      if (!canUseAi) {
        return finalizeWithRule(reply, body, traceId, 'unconfigured')
      }

      const controller = new AbortController()
      let firstChunkReceived = false
      let gotAnyChunk = false
      const texts: string[] = []

      const firstChunkTimer = setTimeout(() => {
        if (!firstChunkReceived) controller.abort()
      }, FIRST_CHUNK_TIMEOUT_MS)
      const totalTimer = setTimeout(() => controller.abort(), TOTAL_TIMEOUT_MS)

      // 客户端断开 → 中止上游，防止 token 白烧
      request.raw.on('close', () => controller.abort())

      const meta: SseMeta = {
        engine: 'ai',
        model: config.DEEPSEEK_MODEL,
        traceId,
      }
      writeEvent(reply, 'meta', meta)

      try {
        const prompt = buildPrompt(body)
        for await (const chunk of streamChat(
          [
            { role: 'system', content: '你是晚霞摄影顾问，用简洁中文解释当晚拍摄条件，不超过120字。' },
            { role: 'user', content: prompt },
          ],
          controller.signal,
        )) {
          if (!firstChunkReceived) {
            firstChunkReceived = true
            clearTimeout(firstChunkTimer)
          }
          gotAnyChunk = true
          texts.push(chunk)
          writeEvent(reply, 'delta', { text: chunk } satisfies SseDelta)
        }

        if (!gotAnyChunk) {
          // 流正常结束但无内容 → 降级
          writeEvent(reply, 'done', evaluateRule(body))
        } else {
          const done: SseDone = { ...evaluateRule(body), usage: emptyUsage() }
          writeEvent(reply, 'done', done)
        }
      } catch (err) {
        // 超时 / 上游失败 / 客户端断开 → 输出规则引擎结果
        app.log.warn({ err, traceId }, 'AI 流失败，降级规则引擎')
        // 若 meta 已声明 ai，补一条 rule meta 让客户端切换徽标
        const fallbackMeta: SseMeta = { engine: 'rule', traceId, reason: 'timeout' }
        writeEvent(reply, 'meta', fallbackMeta)
        writeEvent(reply, 'done', evaluateRule(body))
      } finally {
        clearTimeout(firstChunkTimer)
        clearTimeout(totalTimer)
        reply.raw.end()
      }
    },
  )
}

function buildPrompt(body: ParsedForecast): string {
  const factors = Object.entries(body.factors)
    .map(([k, v]) => `${k}=${v}`)
    .join(', ')
  return `日期 ${body.date}，坐标 (${body.lat}, ${body.lng})，气象因子 ${factors}。请用中文解释今晚是否适合拍晚霞。`
}

function finalizeWithRule(
  reply: FastifyReply,
  body: ParsedForecast,
  traceId: string,
  reason: 'unconfigured' | 'timeout',
): void {
  const meta: SseMeta = { engine: 'rule', traceId, reason }
  writeEvent(reply, 'meta', meta)
  writeEvent(reply, 'done', evaluateRule(body))
  reply.raw.end()
}

let aiCallCount = 0
let aiCountWindow = Date.now()
function dailyBudgetExceeded(): boolean {
  const now = Date.now()
  if (now - aiCountWindow >= 24 * 60 * 60 * 1000) {
    aiCallCount = 0
    aiCountWindow = now
  }
  return ++aiCallCount > config.AI_DAILY_BUDGET
}
