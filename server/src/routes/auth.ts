import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { AppError, Errors } from '../http/errors.js'
import { ok } from '../http/response.js'
import { clearAuthCookie, setAuthCookie, verifyCredentials, issueToken } from '../plugins/auth.js'

const LoginSchema = z.object({
  email: z.string().min(1),
  password: z.string().min(1),
})

export async function authRoutes(app: FastifyInstance): Promise<void> {
  // 登录限流 5/min，防止暴力破解
  app.post('/api/auth/login', { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } }, async (request, reply) => {
    const parsed = LoginSchema.safeParse(request.body)
    if (!parsed.success) throw Errors.badRequest('邮箱或密码格式错误')

    const user = verifyCredentials(parsed.data.email, parsed.data.password)
    if (!user) throw new AppError(401, '邮箱或密码错误', 401)

    setAuthCookie(reply, issueToken(user))
    return ok(request, { sub: user.email, role: user.role, nickname: user.nickname })
  })

  app.post('/api/auth/logout', async (request, reply) => {
    clearAuthCookie(reply)
    return ok(request, { success: true })
  })
}

