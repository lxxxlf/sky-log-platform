import { test, expect } from '@playwright/test'

/**
 * T12 · E2E：登录 → 上传 → 相册可见
 *
 * 前置：后端 8080（admin/admin123）、前端 5173 均已启动。
 * 浏览器不可用环境标"需人工"，命令：cd server && npx playwright test
 */
test('登录→上传→相册可见', async ({ page }) => {
  // 1) 登录
  await page.goto('/login')
  await page.locator('input[placeholder*="用户名"]').fill('admin')
  await page.locator('input[type="password"]').fill('admin123')
  await page.getByRole('button', { name: /登录/ }).click()
  await expect(page).toHaveURL(/(dashboard|records|$)/, { timeout: 15_000 })

  // 2) 进入相册，打开上传弹窗
  await page.goto('/records')
  await expect(page.getByText('天空记录').or(page.getByText('我的记录'))).toBeTruthy()
  await page.getByRole('button', { name: /上传/ }).first().click()

  // 3) 选择一张合法 PNG（1x1），触发 EXIF 解析
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
    'base64',
  )
  await page.locator('input[type="file"]').setInputFiles({ name: 'e2e-test.png', mimeType: 'image/png', buffer: png })

  // 4) 填必填项并逐步提交
  await page.getByRole('button', { name: '下一步' }).click()
  const title = `E2E 上传验证 ${Date.now()}`
  await page.locator('input[placeholder*="标题"]').fill(title)
  if (await page.locator('.el-select').count()) {
    await page.locator('.el-select').first().click()
    await page.getByText('杭州').first().click()
  }
  await page.getByRole('button', { name: /下一步|保存记录/ }).click()
  await page.getByRole('button', { name: /保存记录/ }).click()

  // 5) 成功提示 + 相册可见
  await expect(page.getByText(/上传成功|记录保存成功/)).toBeTruthy({ timeout: 20_000 })
  await page.goto('/records')
  await expect(page.getByText(title)).toBeTruthy({ timeout: 15_000 })
})
