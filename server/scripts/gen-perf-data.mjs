#!/usr/bin/env node
/**
 * T06 · 生成 2000 条性能测试数据（确定性，可重复）。
 *
 * 基于 T09 的 300 条真实气象演示记录循环扩展，id 从 10001 起，
 * created_at 按 id 递增（游标分页靠它排序）。输出 backend/src/main/resources/seed/perf-records.json。
 *
 * 用法：node scripts/gen-perf-data.mjs [条数]
 * 导入方式（需人工在本地执行，不污染阶段一数据）：见 docs/perf.md
 */
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const SRC = resolve(__dirname, '../../backend/src/main/resources/seed/demo-records.json')
const OUT = resolve(__dirname, '../../backend/src/main/resources/seed/perf-records.json')
const N = Number(process.argv[2] || 2000)

const base = JSON.parse(await readFile(SRC, 'utf8')).records
const records = []
for (let i = 0; i < N; i++) {
  const src = base[i % base.length]
  const created = new Date(Date.UTC(2025, 0, 1) + i * 60000).toISOString().slice(0, 19).replace('T', ' ')
  records.push({ ...src, id: 10001 + i, createdAt: created, updatedAt: created })
}
await writeFile(OUT, JSON.stringify({ meta: { count: N, source: 'demo-records.json 循环扩展', deterministic: true }, records }, null, 2), 'utf8')
console.log(`已写入 ${OUT}：${N} 条（id 10001-${10000 + N}）`)
