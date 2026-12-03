<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">月度热力矩阵</h2>
        <p class="page-desc">年 × 月份矩阵，颜色深浅表示当月拍摄活跃度</p>
      </div>
      <el-radio-group v-model="metric">
        <el-radio-button value="count">拍摄数量</el-radio-button>
        <el-radio-button value="avgCloud">平均云量</el-radio-button>
        <el-radio-button value="avgScore">出片指数</el-radio-button>
      </el-radio-group>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>{{ metricLabel }}</span></div>
      <div ref="chartRef" class="chart-box tall"></div>
    </div>

    <div class="panel-card mt">
      <div class="panel-title"><span>各月明细</span></div>
      <el-table class="mobile-table heatmap-table" :data="tableData" size="small" style="width: 100%">
        <el-table-column label="月份" width="110" prop="label" />
        <el-table-column label="拍摄数量" width="110">
          <template #default="{ row }">
            <b>{{ row.count }}</b> 张
          </template>
        </el-table-column>
        <el-table-column label="平均云量" width="120">
          <template #default="{ row }">{{ row.avgCloud }}%</template>
        </el-table-column>
        <el-table-column label="平均出片指数" min-width="180">
          <template #default="{ row }">
            <el-progress :percentage="row.avgScore" :stroke-width="8" :color="scoreColor(row.avgScore)" :format="() => row.avgScore" />
          </template>
        </el-table-column>
        <el-table-column label="活跃度" min-width="150">
          <template #default="{ row }">
            <el-rate :model-value="Math.min(5, Math.ceil(row.count / 8))" disabled size="small" />
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import echarts from '@/utils/echarts'
import { analysisApi } from '@/api'
import { bindChartResize } from '@/utils/chartResize'

const metric = ref('count')
const raw = ref([])
const chartRef = ref()
let chart = null
let stopResizeWatch = null

const metricLabel = computed(
  () => ({ count: '拍摄数量热力图', avgCloud: '平均云量热力图', avgScore: '出片指数热力图' })[metric.value]
)

const tableData = computed(() => {
  if (!raw.value.length) return []
  return raw.value[0].months
    .map((m) => ({ ...m, label: `${raw.value[0].year} 年 ${m.month} 月` }))
    .filter((m) => m.count > 0)
})

function scoreColor(s) {
  if (s >= 80) return '#16a34a'
  if (s >= 60) return '#3b82f6'
  if (s >= 40) return '#f59e0b'
  return '#9ca3af'
}

function render() {
  if (!raw.value.length) return
  const data = []
  raw.value.forEach((y, yi) => {
    y.months.forEach((m, mi) => {
      data.push([mi, yi, m[metric.value]])
    })
  })
  const max = Math.max(...data.map((d) => d[2]))
  const min = Math.min(...data.map((d) => d[2]))

  chart = echarts.init(chartRef.value)
  chart.setOption({
    tooltip: {
      formatter: (p) => {
        const [mi, yi, v] = p.data
        const y = raw.value[yi]
        const m = y.months[mi]
        return `${y.year} 年 ${mi + 1} 月<br/>拍摄 ${m.count} 张<br/>平均云量 ${m.avgCloud}%<br/>出片指数 ${m.avgScore}`
      }
    },
    grid: { left: 60, right: 24, top: 20, bottom: 60 },
    xAxis: {
      type: 'category',
      data: Array.from({ length: 12 }, (_, i) => i + 1 + '月'),
      splitArea: { show: true },
      axisLine: { show: false }
    },
    yAxis: {
      type: 'category',
      data: raw.value.map((y) => y.year),
      splitArea: { show: true },
      axisLine: { show: false }
    },
    visualMap: {
      min,
      max,
      calculable: true,
      orient: 'horizontal',
      left: 'center',
      bottom: 10,
      inRange: { color: ['#f0fdf4', '#bbf7d0', '#4ade80', '#16a34a', '#14532d'] }
    },
    series: [
      {
        type: 'heatmap',
        data,
        label: {
          show: true,
          formatter: (p) => (p.data[2] ? p.data[2] : ''),
          fontSize: 11
        },
        itemStyle: { borderColor: '#fff', borderWidth: 2, borderRadius: 4 },
        emphasis: { itemStyle: { shadowBlur: 8, shadowColor: 'rgba(0,0,0,0.2)' } }
      }
    ]
  })
}

function onResize() {
  chart?.resize()
}

onMounted(async () => {
  const res = await analysisApi.getMonthlyHeatmap()
  raw.value = res.data
  render()
  stopResizeWatch = bindChartResize(
    () => [chart],
    () => [chartRef.value]
  )
  window.addEventListener('resize', onResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  stopResizeWatch?.()
  chart?.dispose()
})
</script>

<style scoped>
.tall {
  height: 380px;
}
.mt {
  margin-top: 16px;
}

@media (max-width: 768px) {
  :deep(.heatmap-table) {
    td:nth-child(1)::before { content: '月份'; }
    td:nth-child(2)::before { content: '拍摄数量'; }
    td:nth-child(3)::before { content: '平均云量'; }
    td:nth-child(4)::before { content: '平均出片指数'; }
    td:nth-child(5)::before { content: '活跃度'; }
  }
}
</style>
