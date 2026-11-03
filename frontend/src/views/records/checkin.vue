<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">天空打卡热力图</h2>
        <p class="page-desc">像 GitHub 贡献图一样，展示你每天记录天空的频率</p>
      </div>
    </div>

    <div class="stat-row">
      <el-row :gutter="16">
        <el-col :span="6"><div class="stat-card"><div class="stat-info">
          <div class="stat-label">累计打卡天数</div><div class="stat-value">{{ stats.days }}</div>
        </div></div></el-col>
        <el-col :span="6"><div class="stat-card"><div class="stat-info">
          <div class="stat-label">最长连续记录</div><div class="stat-value">{{ stats.streak }} <small style="font-size:13px">天</small></div>
        </div></div></el-col>
        <el-col :span="6"><div class="stat-card"><div class="stat-info">
          <div class="stat-label">单日最多记录</div><div class="stat-value">{{ stats.max }} <small style="font-size:13px">张</small></div>
        </div></div></el-col>
        <el-col :span="6"><div class="stat-card"><div class="stat-info">
          <div class="stat-label">平均每天云量</div><div class="stat-value">{{ stats.avgCloud }}<small style="font-size:13px">%</small></div>
        </div></div></el-col>
      </el-row>
    </div>

    <div class="panel-card">
      <div class="panel-title">
        <span>{{ currentYear }} 年记录分布</span>
        <div class="legend">
          <span>少</span>
          <i v-for="l in 5" :key="l" :style="{ background: levelColor(l - 1) }" />
          <span>多</span>
        </div>
      </div>
      <div v-loading="loading" class="calendar-wrap">
        <div class="week-cols">
          <span v-for="w in weekLabels" :key="w">{{ w }}</span>
        </div>
        <div class="cal-scroll">
          <div class="months-row">
            <span v-for="(m, i) in monthLabels" :key="i" :style="{ left: m.offset + 'px' }">{{ m.label }}</span>
          </div>
          <div class="grid">
            <el-tooltip
              v-for="cell in cells"
              :key="cell.date"
              :content="cell.tip"
              placement="top"
            >
              <div class="cell" :style="{ background: levelColor(cell.level) }" />
            </el-tooltip>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { recordApi } from '@/api'

const loading = ref(false)
const raw = ref([])

const weekLabels = ['一', '', '三', '', '五', '', '日']

// 当前自然年（不要硬编码年份，否则跨年之后热力图会整体空白）
const currentYear = new Date().getFullYear()

// 生成当前年份全年日历网格
const cells = computed(() => {
  const map = {}
  raw.value.forEach((i) => (map[i.date] = i))
  const out = []
  const start = new Date(currentYear, 0, 1)
  const end = new Date(currentYear, 11, 31)
  const cur = new Date(start)
  // 对齐到周一
  const dayOffset = (cur.getDay() + 6) % 7
  cur.setDate(cur.getDate() - dayOffset)
  const maxCount = Math.max(1, ...raw.value.map((i) => i.count))
  while (cur <= end || out.length < 371) {
    const ds = fmt(cur)
    const item = map[ds]
    let level = -1
    if (item) {
      const ratio = item.count / maxCount
      level = ratio > 0.75 ? 4 : ratio > 0.5 ? 3 : ratio > 0.25 ? 2 : 1
    }
    out.push({
      date: ds,
      level,
      tip: item ? `${ds}\n记录 ${item.count} 张，当日平均云量 ${item.avgCloud}%` : `${ds}\n未记录`
    })
    cur.setDate(cur.getDate() + 1)
    if (out.length > 400) break
  }
  return out
})

const monthLabels = computed(() => {
  const labels = []
  for (let m = 0; m < 12; m++) {
    const first = new Date(currentYear, m, 1)
    const dayOffset = (first.getDay() + 6) % 7
    labels.push({ label: `${m + 1}月`, offset: m * 4.4285 * 14 + dayOffset * 14 })
  }
  return labels
})

const stats = computed(() => {
  if (!raw.value.length) return { days: 0, streak: 0, max: 0, avgCloud: 0 }
  const sorted = [...raw.value].map((i) => i.date).sort()
  let streak = 1
  let cur = 1
  for (let i = 1; i < sorted.length; i++) {
    const p = new Date(sorted[i - 1])
    const c = new Date(sorted[i])
    cur = (c - p) / 86400000 === 1 ? cur + 1 : 1
    streak = Math.max(streak, cur)
  }
  return {
    days: raw.value.length,
    streak,
    max: Math.max(...raw.value.map((i) => i.count)),
    avgCloud: Math.round(raw.value.reduce((s, i) => s + i.avgCloud, 0) / raw.value.length)
  }
})

function fmt(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function levelColor(level) {
  if (level < 0) return '#ebedf0'
  const colors = ['#c6e48b', '#7bc96f', '#239a3b', '#196127', '#0d4217']
  return colors[Math.min(4, level)]
}

onMounted(async () => {
  loading.value = true
  try {
    const res = await recordApi.getCheckinMap()
    raw.value = res.data
  } finally {
    loading.value = false
  }
})
</script>

<style scoped lang="scss">
.stat-row {
  margin-bottom: 16px;
}

.legend {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--sk-text-secondary);

  i {
    width: 12px;
    height: 12px;
    border-radius: 3px;
    display: inline-block;
  }
}

.calendar-wrap {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 8px;
}

.week-cols {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-top: 20px;

  span {
    height: 14px;
    line-height: 14px;
    font-size: 11px;
    color: var(--sk-text-secondary);
  }
}

.cal-scroll {
  min-width: 0;
}

.months-row {
  position: relative;
  height: 20px;
  margin-bottom: 4px;

  span {
    position: absolute;
    font-size: 11px;
    color: var(--sk-text-secondary);
    white-space: nowrap;
  }
}

.grid {
  display: grid;
  grid-template-rows: repeat(7, 14px);
  grid-auto-flow: column;
  grid-auto-columns: 14px;
  gap: 3px;
}

.cell {
  width: 14px;
  height: 14px;
  border-radius: 3px;
  cursor: pointer;
  transition: transform 0.1s;

  &:hover {
    transform: scale(1.25);
  }
}
</style>
