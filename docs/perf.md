# T06 相册性能说明与实测记录

## 已落地的优化（可代码核验）

| 项 | 实现位置 | 说明 |
|---|---|---|
| 游标分页 | `SkyRecordMapper.xml#selectByCursor`、`RecordService#cursorPage`、`GET /api/records/cursor` | `(created_at, id) < (?, ?)` 行值比较，服务端分页，前端零全量拉取 |
| 游标精度 | `RecordService#cursorPage` | ISO_LOCAL_DATE_TIME 编码（微秒精度），避免 epochMilli 截断丢记录 |
| 响应式列数 | `records/index.vue#calcColumns` | <768px=2 列、<1280px=3 列、≥1280px=4 列 |
| 触底加载 | `IntersectionObserver`（rootMargin 200px） | 卸载 `disconnect()`，路由往返由 `lastFilterKey` + `loadingMore` 双 guard 防重复 |
| LQIP | `frontend/src/utils/lqip.ts` | 演示图复用 `sky-NN.thumb.webp`（400px），img 固定 400×250 预留空间防 CLS |
| 图片尺寸 | `records/index.vue` 卡片 `<img>` | 带 `width="400" height="250"` + `loading="lazy"` |
| 去重合并 | `loadMore()` | 按 id Set 去重，快滑/往返不产生重复 key |
| 2000 条测试数据 | `server/seed/perf-records.json`（`gen-perf-data.mjs` 生成，确定性幂等） | 备用灌库数据，含独立 created_at/id 序列 |

## 游标分页正确性验证（已实测）

命令：`cd server && node scripts/verify-cursor.mjs`（后端需先启动，admin/admin123）

```
登录: HTTP 200 token 前缀 eyJhbGciOiJI...
翻页次数: 43
累计条数: 300
唯一 id 数: 300
total 字段: 300
重复检查: PASS
全量覆盖: PASS
游标序单调性: PASS
非法游标回退: PASS(返回首页)
筛选 minScore=78: 0 条, 全部>=78=true
总体: PASS
```

**过程中发现并修复的真实 bug**：初版游标用 `epochMilli` 编码，而 H2 `created_at` 为微秒精度（如 `.219070`），截断到 `.219000` 后同毫秒内的 292–295 号记录被永久跳过（首次验证仅得 281/300）。改用 `ISO_LOCAL_DATE_TIME` 字符串编码后 300/300 全量覆盖、单调性 PASS。

## 需人工验证项（当前沙箱无可用浏览器，Chrome 无法启动）

以下门禁必须在有 GUI 的本机执行，代理无法代劳，如实标注 **需人工**：

| 门禁项 | 目标 | 本机验证步骤 |
|---|---|---|
| 2000 条平均 FPS | ≥ 55 | 灌入 `perf-records.json` → Chrome DevTools → Performance → 录制 30 秒滚动 → 查看 FPS 均值 |
| 长任务 | 无 >50ms | 同一次录制的 Main 轨道，筛选 Long task >50ms |
| Lighthouse LCP | < 2.0s | DevTools → Lighthouse → Performance，注意首屏图片是否命中 LQIP |
| Lighthouse CLS | < 0.1 | 同上；img 已有 width/height，预期稳定 |
| Network 无重复请求 | 0 重复 | Network 面板勾选 Fetch/XHR，滚动到底部再返回，观察 `/records/cursor` 是否重复 |

**灌 2000 条数据的本机步骤**（不破坏现有库）：备份当前 H2 文件 → 停后端 → 将 `perf-records.json` 的 `records` 替换 `demo-records.json` → 删除 `.db` → 重启后端自动灌库 → 验证后恢复备份。

> 结论：游标分页的**正确性门禁已全部实测通过**；FPS/LCP/CLS/重复请求属浏览器运行时指标，需人工在 GUI 环境补齐，未实测前不写"已完成"。
