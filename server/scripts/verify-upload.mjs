#!/usr/bin/env node
/**
 * T07 上传接口门禁验证：401 / 413 / 400 / 成功上传
 * 用法：node scripts/verify-upload.mjs [baseUrl]
 */
const BASE = process.argv[2] || 'http://localhost:8080'

async function main() {
  // ① 无鉴权 → 401
  const noAuth = await fetch(`${BASE}/api/records`, {
    method: 'POST',
    body: (() => { const f = new FormData(); f.append('file', new Blob(['x']), 'a.jpg'); return f })(),
  })
  const noAuthBody = await noAuth.json()
  console.log('① 无鉴权:', `code=${noAuthBody.code}`, noAuthBody.code === 401 ? 'PASS' : 'FAIL')

  const token = (await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  }).then((r) => r.json())).data.token
  const H = { Authorization: `Bearer ${token}` }

  // ② 超 10MB → 413
  const big = new File([new Uint8Array(12 * 1024 * 1024)], 'big.jpg', { type: 'image/jpeg' })
  const fd2 = new FormData(); fd2.append('file', big)
  const bigRes = await fetch(`${BASE}/api/records`, { method: 'POST', headers: H, body: fd2 }).then((r) => r.json())
  console.log('② 超 10MB:', `code=${bigRes.code}`, bigRes.code === 413 ? 'PASS' : 'FAIL', bigRes.message || '')

  // ③ 不支持格式 → 400
  const fd3 = new FormData(); fd3.append('file', new File(['x'], 'note.txt', { type: 'text/plain' }))
  const badRes = await fetch(`${BASE}/api/records`, { method: 'POST', headers: H, body: fd3 }).then((r) => r.json())
  console.log('③ 非法格式:', `code=${badRes.code}`, badRes.code === 400 ? 'PASS' : 'FAIL', badRes.message || '')

  // ④ 合法 PNG 上传 → 成功并返回 URL（1x1 透明 PNG）
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64')
  const fd4 = new FormData()
  fd4.append('file', new Blob([png], { type: 'image/png' }), 'test.png')
  fd4.append('meta', JSON.stringify({ title: 'T07 上传验证', cityName: '杭州', shootTime: '2025-06-21 18:30:00', latitude: 30.27, longitude: 120.15 }))
  const okRes = await fetch(`${BASE}/api/records`, { method: 'POST', headers: H, body: fd4 }).then((r) => r.json())
  console.log('④ 合法上传:', `code=${okRes.code}`, okRes.code === 200 ? 'PASS' : 'FAIL', okRes.data?.imageUrl || okRes.message || '')
  const url = okRes.data?.imageUrl
  if (url) {
    const img = await fetch(`${BASE}${url}`)
    console.log('   图片可访问:', `HTTP=${img.status}`, img.status === 200 ? 'PASS' : 'FAIL')
  }
}

main().catch((e) => { console.error('ERROR', e.message); process.exit(1) })
