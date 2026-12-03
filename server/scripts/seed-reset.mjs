#!/usr/bin/env node
/**
 * T02 · 重置演示数据
 *
 * H2 文件库不支持像 Postgres 那样一条 TRUNCATE 语句清空所有表，
 * 因此这里的"重置"= 删除 H2 数据库文件，下次后端启动时 DataSeeder
 * 会从 seed/demo-records.json（真实气象）重新灌入 300 条记录。
 *
 * 幂等保证：重复执行结果一致——因为数据源 JSON 是确定性的（见 seed.mjs）。
 *
 * 用法：node scripts/seed-reset.mjs
 */
import { rm, access, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, resolve, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '../../')
const DB_CANDIDATES = [
  join(ROOT, 'data', 'skylog.mv.db'),
  join(ROOT, 'backend', 'data', 'skylog.mv.db'),
  join(ROOT, 'data', 'skylog.trace.db'),
  join(ROOT, 'backend', 'data', 'skylog.trace.db')
]

async function main() {
  const t0 = Date.now()
  let removed = 0
  for (const f of DB_CANDIDATES) {
    try {
      await access(f)
      const info = await stat(f)
      await rm(f, { force: true })
      console.log(`已删除 ${f.replace(ROOT, '.')} (${(info.size / 1024).toFixed(0)}KB)`)
      removed++
    } catch { /* 文件不存在，跳过 */ }
  }
  console.log(removed ? `完成，共删除 ${removed} 个数据库文件，耗时 ${Date.now() - t0}ms` : '未发现 H2 数据库文件，无需重置')
  console.log('下次启动后端时，将从 seed/demo-records.json 重新灌入 300 条真实气象演示记录。')
  console.log('提示：请先停止正在运行的后端，否则文件可能被占用。')
}

main().catch((e) => { console.error('重置失败：', e); process.exit(1) })
