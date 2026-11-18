import { buildApp } from './app.js'
import { config } from './config.js'

async function main(): Promise<void> {
  const app = await buildApp()
  const address = await app.listen({ port: config.PORT, host: '0.0.0.0' })
  app.log.info(`天空观测台 BFF 已启动: ${address}`)

  const shutdown = async (signal: string): Promise<void> => {
    app.log.info({ signal }, '收到退出信号，正在关闭')
    await app.close()
    process.exit(0)
  }
  process.on('SIGINT', () => void shutdown('SIGINT'))
  process.on('SIGTERM', () => void shutdown('SIGTERM'))
}

main().catch((err: unknown) => {
  console.error('启动失败:', err)
  process.exit(1)
})
