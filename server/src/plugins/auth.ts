import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { config } from '../config.js'
import { Errors } from '../http/errors.js'
import type { MemoryUser, Role, SessionUser } from '../types.js'

/**
 * 临时鉴权：内存用户表 + HMAC-SHA256 签名的 Cookie token。
 * 接口形态与将来数据库版保持一致，便于后续无感替换。
 */

// TODO(T02): 替换为数据库用户表；密码改为 bcrypt/argon2 哈希
const USERS: readonly MemoryUser[] = [
  { email: 'admin', password: 'admin123', nickname: '管理员', role: 'admin' },
  { email: 'demo', password: 'demo1234', nickname: '演示用户', role: 'user' },
]

// AUTH_SECRET 缺省随机生成：重启后旧 Cookie 失效，符合本地开发预期
const secret = config.AUTH_SECRET ?? randomBytes(32).toString('hex')
if (!config.AUTH_SECRET) {
  console.warn('[auth] AUTH_SECRET 未设置，已随机生成；重启后旧登录态失效。生产环境必须配置。')
}

const TOKEN_MAX_AGE = 60 * 60 * 24 // 24h，单位秒

function base64url(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url')
}

function sign(payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

export function issueToken(user: MemoryUser): string {
  const payload: SessionUser = {
    sub: user.email,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + TOKEN_MAX_AGE,
  }
  const body = base64url(JSON.stringify(payload))
  return `${body}.${sign(body)}`
}

function verifyToken(token: string | undefined): SessionUser | null {
  if (!token) return null
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [body, sig] = parts as [string, string]
  const expected = sign(body)
  // 定长比较防时序攻击
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    const parsed: unknown = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
    if (typeof parsed !== 'object' || parsed === null) return null
    const obj = parsed as Record<string, unknown>
    if (
      typeof obj.sub !== 'string' ||
      (obj.role !== 'admin' && obj.role !== 'user') ||
      typeof obj.exp !== 'number'
    ) {
      return null
    }
    if (obj.exp * 1000 <= Date.now()) return null
    return { sub: obj.sub, role: obj.role as Role, exp: obj.exp }
  } catch {
    return null
  }
}

export function verifyCredentials(email: string, password: string): MemoryUser | null {
  // TODO(T02): 改查数据库 + 密码哈希校验
  return USERS.find((u) => u.email === email && u.password === password) ?? null
}

/** 把会话挂到 request.user 上 */
declare module 'fastify' {
  interface FastifyRequest {
    user: SessionUser | null
  }
}

export async function authPlugin(app: FastifyInstance): Promise<void> {
  app.decorateRequest('user', null)

  // 从 Cookie 解析并挂载用户；解析失败不在此拦截，由 requireAuth 统一处理
  app.addHook('onRequest', async (request) => {
    const token = request.cookies?.token
    request.user = verifyToken(token)
  })
}

/** 路由级前置守卫 */
export async function requireAuth(request: FastifyRequest): Promise<void> {
  if (!request.user) throw Errors.unauthorized()
}

/** 管理员守卫 */
export async function requireAdmin(request: FastifyRequest): Promise<void> {
  if (!request.user) throw Errors.unauthorized()
  if (request.user.role !== 'admin') throw Errors.forbidden()
}

export function setAuthCookie(reply: FastifyReply, token: string): void {
  void reply.setCookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: TOKEN_MAX_AGE,
    secure: false, // 本地 HTTP 开发；T03 上 HTTPS 后改为 true
  })
}

export function clearAuthCookie(reply: FastifyReply): void {
  void reply.clearCookie('token', { path: '/' })
}
