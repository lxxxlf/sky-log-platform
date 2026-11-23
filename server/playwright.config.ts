import { defineConfig, devices } from '@playwright/test'

/**
 * T12 · E2E 配置：登录 → 上传 → 相册可见
 * 前端 5173（Vite）、后端 8080（Spring Boot）需可启动。
 * 浏览器受限环境（如本沙箱）无法执行，需人工在本机 `npx playwright test`。
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:5173',
    trace: 'on-first-retry',
    ...devices['Desktop Chrome'],
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // CI 中由 job 启动服务；本机可取消注释自动启动
  // webServer: [
  //   { command: 'npm run dev -- --port 5173', url: 'http://localhost:5173', reuseExistingServer: true },
  // ],
})
