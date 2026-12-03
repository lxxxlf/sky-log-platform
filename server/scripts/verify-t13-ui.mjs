/**
 * T13 UI 自测：375 / 768 / 1440 三宽度截图 + L1~L4 关键交互断言。
 * 前置：8080(Spring)、8787(BFF)、5173(Vite) 已启动；使用系统 Chrome，无新增依赖。
 * 用法：cd server && node scripts/verify-t13-ui.mjs
 */
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = 'http://127.0.0.1:5173'
const CHROME =
  process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const SHOTS = fileURLToPath(new URL('../../docs/screenshots/', import.meta.url))
const WIDTHS = [375, 768, 1440]
const ROUTES = [
  ['dashboard', '/dashboard'],
  ['records', '/records'],
  ['knowledge', '/knowledge'],
  ['assistant', '/assistant'],
  ['points', '/points'],
  ['admin', '/admin']
]

const results = []
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`)
}

async function shot(page, width, name) {
  const file = path.join(SHOTS, `T13-${width}-${name}.png`)
  await page.screenshot({ path: file, fullPage: true })
  const size = fs.statSync(file).size
  check(`截图 ${width} ${name}`, size > 1000, `${size}B`)
}

async function login(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 900 } })
  const page = await context.newPage()
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' })
  await page.locator('input[placeholder="用户名"]').fill('admin')
  await page.locator('input[placeholder="密码"]').fill('admin123')
  await page.getByRole('button', { name: /登\s*录/ }).click()
  await page.waitForURL('**/dashboard', { timeout: 20000 })
  return { context, page }
}

async function goto(page, route) {
  await page.goto(`${BASE}/#${route}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1400)
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true })
  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  })

  try {
    for (const width of WIDTHS) {
      const { context, page } = await login(browser, width)
      for (const [name, route] of ROUTES) {
        await goto(page, route)
        const overflow = await page.locator('.main').evaluate((el) => el.scrollWidth - el.clientWidth)
        check(`${width} ${name} 无横向溢出`, overflow <= 2, `${overflow}px`)
        await shot(page, width, name)
      }

      // L4：侧栏在 ≤768px 进抽屉，>768px 保持固定侧栏
      await goto(page, '/dashboard')
      const asideCount = await page.locator('.layout > .aside').count()
      if (width <= 768) {
        check(`${width} 侧栏抽屉化`, asideCount === 0, `固定侧栏=${asideCount}`)
        await page.locator('.header-left .collapse-btn').click()
        await page.waitForSelector('.el-drawer:visible', { timeout: 5000 })
        await page.waitForTimeout(500) // 等抽屉滑入动画结束再截图
        check(`${width} 抽屉可展开`, true)
        await shot(page, width, 'drawer')
        await page.keyboard.press('Escape')
      } else {
        check(`${width} 固定侧栏保留`, asideCount === 1, `固定侧栏=${asideCount}`)
      }

      // L4：KPI 2×2（前四张卡片应落在两行）
      const tops = await page.locator('.stat-row .stat-card').evaluateAll((els) =>
        els.slice(0, 4).map((el) => Math.round(el.getBoundingClientRect().top))
      )
      check(`${width} KPI 2×2`, new Set(tops.slice(0, 2)).size === 1 && new Set(tops.slice(2, 4)).size === 1, `tops=${tops.join(',')}`)

      // L4：表格转卡片
      await goto(page, '/points')
      const tableCss = await page.locator('.points-table td.el-table__cell').first().evaluate((el) => ({
        display: getComputedStyle(el).display,
        header: getComputedStyle(el.closest('.el-table').querySelector('.el-table__header-wrapper')).display
      }))
      if (width <= 768) {
        check(`${width} 表格转卡片`, tableCss.display === 'flex' && tableCss.header === 'none', JSON.stringify(tableCss))
      } else {
        check(`${width} 表格保持原样`, tableCss.display !== 'flex', JSON.stringify(tableCss))
      }

      await context.close()
    }

    // L1：灯箱预览主图，列表缩略图
    {
      const { context, page } = await login(browser, 1440)
      await goto(page, '/records')
      const src = await page.locator('.card-photo img').first().getAttribute('src')
      check('L1 列表使用 thumbUrl', !!src && src.includes('.thumb.webp'), src || '')
      await page.locator('.card-photo').first().click()
      await page.waitForSelector('.el-image-viewer__img', { timeout: 5000 })
      const previewSrc = await page.locator('.el-image-viewer__img').first().getAttribute('src')
      check('L1 灯箱使用主图 imageUrl', !!previewSrc && previewSrc.includes('/demo/sky-') && !previewSrc.includes('.thumb.'), previewSrc || '')
      await shot(page, 1440, 'lightbox')
      await page.keyboard.press('Escape')
      await context.close()
    }

    // L2：延迟接口时骨架可见
    {
      const { context, page } = await login(browser, 1440)
      await page.route('**/api/records/cursor*', async (route) => {
        await new Promise((r) => setTimeout(r, 1500))
        await route.continue()
      })
      await page.goto(`${BASE}/#/records`, { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(400)
      check('L2 相册骨架屏', (await page.locator('.skeleton-card .el-skeleton').count()) >= 4)
      await shot(page, 1440, 'skeleton')
      await context.close()
    }

    // L2：空状态带下一步按钮
    {
      const { context, page } = await login(browser, 375)
      await page.route('**/api/records/cursor*', (route) =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ code: 200, message: '操作成功', data: { list: [], total: 0, hasMore: false, nextCursor: null } })
        })
      )
      await page.goto(`${BASE}/#/records`, { waitUntil: 'domcontentloaded' })
      await page.waitForSelector('.el-empty', { timeout: 10000 })
      const btn = await page.locator('.el-empty button').first().innerText()
      check('L2 空状态带下一步按钮', btn.includes('上传') || btn.includes('重置'), btn)
      await shot(page, 375, 'empty')
      await context.close()
    }

    // L3：逐字显现 + 失败重试
    {
      const { context, page } = await login(browser, 1440)
      await goto(page, '/assistant')
      await page.route('**/api/ai/chat', async (route) => {
        await new Promise((r) => setTimeout(r, 700))
        await route.continue()
      })
      await page.locator('.sg-tag').first().click()
      await page.waitForSelector('.thinking', { timeout: 5000 })
      check('L3 思考中动画', true)
      await page.waitForSelector('.typing-caret', { timeout: 8000 })
      const readLen = () => page.locator('.msg.assistant .msg-content').last().evaluate((el) => el.textContent.length)
      const l1 = await readLen()
      await page.waitForTimeout(400)
      const l2 = await readLen()
      check('L3 前端逐字显现', l2 > l1, `${l1}→${l2}`)
      check('L3 模拟标注', (await page.locator('.chat-footnote').innerText()).includes('前端模拟'))
      await shot(page, 1440, 'assistant-typing')

      await page.unroute('**/api/ai/chat')
      await page.route('**/api/ai/chat', (route) => route.abort())
      await page.locator('.chat-input input').fill('测试重试')
      await page.locator('.chat-input button').click()
      await page.waitForSelector('.retry-row button', { timeout: 8000 })
      check('L3 失败可重试', true)
      await page.unroute('**/api/ai/chat')
      await page.locator('.retry-row button').click()
      await page.waitForTimeout(3500)
      check('L3 重试后恢复', (await page.locator('.retry-row button').count()) === 0)
      await context.close()
    }

    // L4：图表容器随窗口 resize
    {
      const { context, page } = await login(browser, 1440)
      await goto(page, '/dashboard')
      const canvas = page.locator('.chart-box canvas').first()
      const wide = await canvas.evaluate((el) => Math.round(el.getBoundingClientRect().width))
      await page.setViewportSize({ width: 768, height: 900 })
      await page.waitForTimeout(900)
      const narrow = await canvas.evaluate((el) => Math.round(el.getBoundingClientRect().width))
      check('L4 图表 resize', wide > narrow && narrow > 100, `${wide}→${narrow}`)
      await context.close()
    }
  } finally {
    await browser.close()
  }

  const failed = results.filter((r) => !r.ok)
  console.log(`\nT13 UI 自测：${results.length - failed.length}/${results.length} PASS`)
  if (failed.length) process.exitCode = 1
}

main().catch((err) => {
  console.error('T13 UI 自测异常：', err)
  process.exitCode = 1
})
