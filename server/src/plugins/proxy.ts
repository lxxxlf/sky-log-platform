import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { config } from '../config.js'

/**
 * BFF 反向代理：除自身显式路由外，/api/* 与 /uploads/* 全部转发到 Spring Boot。
 *
 * 不使用额外代理依赖：Node 20 内置 fetch 足够；Fastify 的静态路由优先于通配符，
 * 因此 /api/ai/chat、/api/health 等 BFF 自有端点不会被这里抢走。
 * 只透传业务头，去掉 hop-by-hop 头，避免 host/content-length 与上游响应冲突。
 */
const HOP_BY_HOP = new Set([
  'host',
  'connection',
  'content-length',
  'transfer-encoding',
  'keep-alive',
  'te',
  'trailer',
  'upgrade',
  'proxy-authenticate',
  'proxy-authorization',
])

function toHeaders(request: FastifyRequest): Record<string, string> {
  const headers: Record<string, string> = {}
  for (const [key, value] of Object.entries(request.raw.headers)) {
    if (value === undefined || HOP_BY_HOP.has(key.toLowerCase())) continue
    headers[key] = Array.isArray(value) ? value.join(', ') : value
  }
  return headers
}

async function bodyBuffer(request: FastifyRequest): Promise<Buffer | undefined> {
  const method = request.method.toUpperCase()
  if (method === 'GET' || method === 'HEAD') return undefined

  if (Buffer.isBuffer(request.body)) return request.body
  if (typeof request.body === 'string') return Buffer.from(request.body)
  if (request.body !== undefined && request.body !== null) {
    return Buffer.from(JSON.stringify(request.body))
  }

  // multipart 等未被 Fastify 解析的流：直接转发原始字节
  if (request.raw.readableEnded) return undefined
  const chunks: Buffer[] = []
  for await (const chunk of request.raw) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array))
  }
  return chunks.length ? Buffer.concat(chunks) : undefined
}

async function forward(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
  const target = new URL(request.url, config.SPRING_BASE)
  const headers = toHeaders(request)
  const body = await bodyBuffer(request)
  if (body?.length && !headers['content-type']) {
    headers['content-type'] = 'application/octet-stream'
  }

  try {
    const upstream = await fetch(target, {
      method: request.method.toUpperCase(),
      headers,
      // Node 的 Buffer 是 ArrayBufferLike，BodyInit 只收标准 Uint8Array，显式转换一次
      body: body ? new Uint8Array(body) : undefined,
      redirect: 'manual',
    })
    const payload = Buffer.from(await upstream.arrayBuffer())

    reply.code(upstream.status)
    upstream.headers.forEach((value, key) => {
      const lower = key.toLowerCase()
      if (HOP_BY_HOP.has(lower) || lower === 'content-encoding') return
      reply.header(key, value)
    })
    return reply.send(upstream.status === 204 ? undefined : payload)
  } catch (err) {
    request.log.warn({ err, target: target.toString() }, 'Spring 上游不可用')
    return reply.code(502).send({
      code: 502,
      data: null,
      message: '上游服务不可用',
      traceId: String(request.id),
    })
  }
}

export async function proxyPlugin(app: FastifyInstance): Promise<void> {
  // multipart 先缓冲成 Buffer 再转发，禁用 Fastify 默认的 415
  app.addContentTypeParser(/^multipart\//, (_request, payload, done) => {
    const chunks: Buffer[] = []
    payload.on('data', (chunk: Buffer) => chunks.push(chunk))
    payload.on('end', () => done(null, Buffer.concat(chunks)))
    payload.on('error', (err: Error) => done(err, undefined))
  })
  app.all('/api/*', forward)
  app.all('/uploads/*', forward)
}
