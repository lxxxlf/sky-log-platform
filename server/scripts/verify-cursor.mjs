#!/usr/bin/env node
/**
 * 游标分页接口验证脚本（T06）
 * 用法：node scripts/verify-cursor.mjs [baseUrl]
 * 前置：后端已启动、admin/admin123 演示账号存在
 */
const BASE = process.argv[2] || 'http://localhost:8080'

async function main() {
  const loginRes = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  })
  const login = await loginRes.json()
  if (login.code !== 200 || !login.data?.token) throw new Error(`登录失败: ${JSON.stringify(login)}`)
  const H = { Authorization: `Bearer ${login.data.token}` }
  console.log('登录: HTTP', loginRes.status, 'token 前缀', login.data.token.slice(0, 12) + '...')

  async function page(cursor, extra = '') {
    const url = `${BASE}/api/records/cursor?size=7${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}${extra}`
    const j = await fetch(url, { headers: H }).then((r) => r.json())
    if (j.code !== 200) throw new Error(`游标查询失败: ${JSON.stringify(j)}`)
    return j.data
  }

  // 遍历所有页
  const allRows = []
  let cursor = null
  let totalReported = -1
  let pageCount = 0
  for (let i = 0; i < 200; i++) {
    const p = await page(cursor)
    if (i === 0) totalReported = p.total
    pageCount++
    allRows.push(...p.list)
    if (!p.hasMore || !p.nextCursor) break
    cursor = p.nextCursor
  }
  const allIds = allRows.map((x) => x.id)
  console.log('翻页次数:', pageCount)
  console.log('累计条数:', allIds.length)
  console.log('唯一 id 数:', new Set(allIds).size)
  console.log('total 字段:', totalReported)
  console.log('重复检查:', new Set(allIds).size === allIds.length ? 'PASS' : 'FAIL')
  console.log('全量覆盖:', allIds.length === totalReported ? 'PASS' : `FAIL(${allIds.length} vs ${totalReported})`)

  // 递减性：按收集顺序比较 createdAt 单调不增，同时间内 id 递减
  let ordered = true
  let badAt = -1
  for (let i = 1; i < allRows.length; i++) {
    const a = allRows[i - 1], b = allRows[i]
    // 降序：前面的时间应 >= 后面；同时间时 id 应递减（前 > 后）
    if (a.createdAt < b.createdAt || (a.createdAt === b.createdAt && a.id < b.id)) { ordered = false; badAt = i; break }
  }
  console.log('游标序单调性:', ordered ? 'PASS' : `FAIL(第${badAt}条: ${allRows[badAt - 1]?.id}@${allRows[badAt - 1]?.createdAt} -> ${allRows[badAt]?.id}@${allRows[badAt]?.createdAt})`)

  // 非法 cursor 安全回退首页
  const bad = await page('not-a-valid-base64!!')
  console.log('非法游标回退:', bad.list?.length > 0 ? 'PASS(返回首页)' : 'FAIL')

  // 带筛选条件
  const filtered = await page(null, '&minScore=78')
  console.log(`筛选 minScore=78: ${filtered.list.length} 条, 全部>=78=${filtered.list.every((x) => x.sunsetScore >= 78)}`)

  const ok = new Set(allIds).size === allIds.length && allIds.length === totalReported && ordered
  console.log('总体:', ok ? 'PASS' : 'FAIL')
  process.exitCode = ok ? 0 : 1
}

main().catch((e) => { console.error('ERROR', e.message); process.exit(1) })
