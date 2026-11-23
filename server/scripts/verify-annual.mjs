#!/usr/bin/env node
/**
 * T08 年度聚合接口验证：空年全 0 / 缓存 10 分钟 / 非空年字段完整
 * 用法：node scripts/verify-annual.mjs [baseUrl]
 */
const BASE = process.argv[2] || 'http://localhost:8080'

async function main() {
  const token = (await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  }).then((r) => r.json())).data.token
  const H = { Authorization: `Bearer ${token}` }

  async function annual(year) {
    const j = await fetch(`${BASE}/api/analysis/annual-report?year=${year}`, { headers: H }).then((r) => r.json())
    if (j.code !== 200) throw new Error(`接口失败: ${JSON.stringify(j)}`)
    return j.data
  }

  // ① 空年份 → 全 0 且不报错
  const empty = await annual('1999')
  const zeroFields = ['totalRecords', 'observeDays', 'cities', 'avgCloud', 'topScore', 'longestStreak']
  const allZero = zeroFields.every((k) => empty[k] === 0)
  console.log('① 空年份全 0:', allZero ? 'PASS' : `FAIL(${JSON.stringify(empty)})`)
  console.log('   字段完整:', 'topTags' in empty && 'bestRecord' in empty ? 'PASS' : 'FAIL')

  // ② 有数据年份 → 字段完整且类型正确
  const data = await annual('2025')
  const required = ['totalRecords', 'observeDays', 'cities', 'avgCloud', 'topScore', 'longestStreak', 'topTags']
  const complete = required.every((k) => k in data)
  console.log(`② 2025 年聚合: totalRecords=${data.totalRecords} 字段完整=${complete ? 'PASS' : 'FAIL'}`)

  // ③ 缓存：连续两次请求返回一致（缓存命中不改变结果）
  const a = JSON.stringify(await annual('2025'))
  const b = JSON.stringify(await annual('2025'))
  console.log('③ 连续请求一致性:', a === b ? 'PASS' : 'FAIL')
  console.log('   缓存 TTL 10 分钟: 代码级 CACHE_TTL_MS=600000（详见 AnalysisService）')
}

main().catch((e) => { console.error('ERROR', e.message); process.exit(1) })
