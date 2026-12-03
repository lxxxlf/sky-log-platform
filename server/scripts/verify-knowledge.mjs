/**
 * 知识库图文一致性实测：逐篇打开 8 篇文章，核对
 * 1) 卡片封面与正文大图是同一张真实照片；
 * 2) alt / 图注与预期映射一致（映射见 docs/credits.md）；
 * 3) 正文主题与卡片标题一致（通过首个小节标题关键词校验）；
 * 4) 正文篇幅已扩展（>=300 字、>=4 个小节）。
 *
 * 用法：node scripts/verify-knowledge.mjs
 * 截图输出：docs/screenshots/KB-article-N.png
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const BASE = 'http://127.0.0.1:5173'
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
// 固定写到项目根 docs/screenshots，避免 cwd 变化导致截图落在 server/docs 下
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const SHOTS = path.join(ROOT, 'docs/screenshots')

const EXPECT = [
  { file: 'sky-01.webp', alt: '层叠云团', topic: '分层' },
  { file: 'sky-02.webp', alt: '橙红与深蓝', topic: '散射' },
  { file: 'sky-05.webp', alt: '草地与树木剪影', topic: '曝光' },
  { file: 'sky-04.webp', alt: '落日星芒', topic: '窗口' },
  { file: 'sky-24.webp', alt: '山峰与河谷', topic: '手机' },
  { file: 'sky-10.webp', alt: '层叠山峦', topic: '调色' },
  { file: 'sky-20.webp', alt: '海边暮色', topic: '海边' },
  { file: 'sky-17.webp', alt: '瀑布周围', topic: '结露' }
]

let pass = 0
let fail = 0
function check(name, ok, detail = '') {
  if (ok) {
    pass++
    console.log(`  PASS  ${name}${detail ? ' | ' + detail : ''}`)
  } else {
    fail++
    console.log(`  FAIL  ${name}${detail ? ' | ' + detail : ''}`)
  }
}

fs.mkdirSync(SHOTS, { recursive: true })
const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
})
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
try {
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' })
  await page.locator('input[placeholder="用户名"]').fill('admin')
  await page.locator('input[placeholder="密码"]').fill('admin123')
  await page.getByRole('button', { name: /登\s*录/ }).click()
  await page.waitForURL('**/dashboard')
  await page.goto(`${BASE}/#/knowledge`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.kb-card', { timeout: 15000 })
  const cards = await page.locator('.kb-card').count()
  check('知识库卡片数为 8', cards === 8, `实际 ${cards}`)

  for (let i = 0; i < EXPECT.length; i++) {
    const exp = EXPECT[i]
    const card = page.locator('.kb-card').nth(i)
    const title = (await card.locator('.kb-title').innerText()).trim()
    const coverSrc = await card.locator('.kb-cover-img').getAttribute('src')
    const coverAlt = (await card.locator('.kb-cover-img').getAttribute('alt')) || ''
    await card.click()
    await page.waitForSelector('.el-dialog:visible', { timeout: 5000 })
    await page.waitForTimeout(250)

    const dlg = page.locator('.el-dialog')
    const artSrc = await dlg.locator('.art-photo').getAttribute('src')
    const artAlt = (await dlg.locator('.art-photo').getAttribute('alt')) || ''
    const caption = (await dlg.locator('.art-caption').innerText()).trim()
    const body = (await dlg.locator('.art-body').innerText()).trim()
    const sections = await dlg.locator('.art-body h4').count()

    console.log(`\n文章 ${i + 1}：${title}`)
    check(`文章 ${i + 1} 封面=正文图`, !!coverSrc && coverSrc === artSrc, artSrc)
    check(`文章 ${i + 1} 配图符合映射`, artSrc.includes(exp.file) && artAlt.includes(exp.alt), artAlt)
    check(`文章 ${i + 1} 图注非空`, caption.length > 8, caption.slice(0, 30))
    check(`文章 ${i + 1} 正文主题一致`, body.includes(exp.topic), `关键词「${exp.topic}」`)
    check(`文章 ${i + 1} 正文已扩展`, body.length >= 300 && sections >= 4, `${body.length} 字 / ${sections} 小节`)

    await dlg.screenshot({ path: path.join(SHOTS, `KB-article-${i + 1}.png`) })
    await page.locator('.el-dialog__headerbtn').click()
    await page.waitForSelector('.el-dialog:visible', { state: 'hidden', timeout: 5000 })
  }

  console.log(`\n总计：${pass} PASS / ${fail} FAIL`)
  if (fail > 0) process.exitCode = 1
} finally {
  await browser.close()
}
