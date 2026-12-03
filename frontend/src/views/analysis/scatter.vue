<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">相关性分析</h2>
        <p class="page-desc">探索气温、湿度、云量与晚霞出片指数之间的关系</p>
      </div>
      <el-select v-model="xKey" style="width: 140px" @change="render">
        <el-option label="气温" value="temperature" />
        <el-option label="湿度" value="humidity" />
        <el-option label="云量" value="cloudCover" />
      </el-select>
    </div>

    <el-row :gutter="16" class="mb">
      <el-col :xs="12" :sm="6">
        <div class="stat-card">
          <div class="stat-icon" style="background: #3b82f6"><el-icon><DataAnalysis /></el-icon></div>
          <div class="stat-info">
            <div class="stat-label">{{ xLabel }} ↔ 出片指数</div>
            <div class="stat-value">{{ corr.toFixed(3) }}</div>
            <div class="stat-sub">{{ corrLevel }}</div>
          </div>
        </div>
      </el-col>
      <el-col :xs="12" :sm="6">
        <div class="stat-card">
          <div class="stat-icon" style="background: #16a34a"><el-icon><Sunny /></el-icon></div>
          <div class="stat-info">
            <div class="stat-label">最佳气温区间</div>
            <div class="stat-value">{{ bestTemp.range }}</div>
            <div class="stat-sub">{{ bestTemp.count }} 条记录</div>
          </div>
        </div>
      </el-col>
      <el-col :xs="12" :sm="6">
        <div class="stat-card">
          <div class="stat-icon" style="background: #8b5cf6"><el-icon><Cloudy /></el-icon></div>
          <div class="stat-info">
            <div class="stat-label">最佳云量区间</div>
            <div class="stat-value">{{ bestCloud.range }}</div>
            <div class="stat-sub">{{ bestCloud.count }} 条记录</div>
          </div>
        </div>
      </el-col>
      <el-col :xs="12" :sm="6">
        <div class="stat-card">
          <div class="stat-icon" style="background: #f59e0b"><el-icon><Star /></el-icon></div>
          <div class="stat-info">
            <div class="stat-label">样本总数</div>
            <div class="stat-value">{{ data.length }}</div>
            <div class="stat-sub">条记录参与分析</div>
          </div>
        </div>
      </el-col>
    </el-row>

    <div class="panel-card">
      <div class="panel-title"><span>{{ xLabel }} 与晚霞出片指数的散点分布</span></div>
      <div ref="chartRef" class="chart-box tall"></div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import echarts from '@/utils/echarts'
import { analysisApi } from '@/api'
import { bindChartResize } from '@/utils/chartResize'

const xKey = ref('temperature')
const data = ref([])
const chartRef = ref()
let chart = null
let stopResizeWatch = null

const xLabel = computed(() => ({ temperature: '气温', humidity: '湿度', cloudCover: '云量' })[xKey.value])

const corr = computed(() => {
  const xs = data.value.map((d) => d[xKey.value])
  const ys = data.value.map((d) => d.sunsetScore)
  const n = xs.length
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = ys.reduce((a, b) => a + b, 0) / n
  let num = 0
  let dx = 0
  let dy = 0
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my)
    dx += (xs[i] - mx) ** 2
    dy += (ys[i] - my) ** 2
  }
  return dx && dy ? num / Math.sqrt(dx * dy) : 0
})

const corrLevel = computed(() => {
  const r = corr.value
  if (r > 0.7) return '强正相关'
  if (r > 0.4) return '中等正相关'
  if (r > 0.1) return '弱正相关'
  if (r > -0.1) return '基本无关'
  if (r > -0.4) return '弱负相关'
  return '中等负相关'
})

function rangeStat(key, buckets) {
  const best = buckets
    .map((b) => {
      const items = data.value.filter((d) => d[key] >= b[0] && d[key] < b[1])
      return { range: `${b[0]} ~ ${b[1]}`, count: items.length, avg: items.length ? items.reduce((s, i) => s + i.sunsetScore, 0) / items.length : 0 }
    })
    .filter((b) => b.count > 3)
    .sort((a, b) => b.avg - a.avg)
  return best[0] || { range: '数据不足', count: 0 }
}

const bestTemp = computed(() => rangeStat('temperature', [[-10, 0], [0, 8], [8, 16], [16, 24], [24, 32], [32, 45]]))
const bestCloud = computed(() => rangeStat('cloudCover', [[0, 20], [20, 40], [40, 60], [60, 80], [80, 101]]))

function render() {
  if (!data.value.length) return
  if (chart) chart.dispose()
  chart = echarts.init(chartRef.value)
  const xs = data.value.map((d) => d[xKey.value])
  const ys = data.value.map((d) => d.sunsetScore)
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length
  const my = ys.reduce((a, b) => a + b, 0) / ys.length

  chart.setOption({
    tooltip: {
      formatter: (p) =>
        `${p.data[3]}<br/>${xLabel.value}: ${p.data[0]}<br/>出片指数: ${p.data[1]}`
    },
    grid: { left: 50, right: 26, top: 26, bottom: 42 },
    xAxis: { type: 'value', name: xLabel.value, scale: true, splitLine: { show: true } },
    yAxis: { type: 'value', name: '出片指数', max: 100, splitLine: { show: true } },
    series: [
      {
        type: 'scatter',
        symbolSize: 9,
        data: data.value.map((d) => [d[xKey.value], d.sunsetScore, d.humidity, `${d.cityName} ${d.shootTime}`]),
        itemStyle: { color: 'rgba(22,163,74,0.55)', borderColor: '#16a34a', borderWidth: 1 }
      },
      {
        type: 'line',
        showSymbol: false,
        data: [
          [Math.min(...xs), my + (mx - Math.min(...xs)) * corr.value],
          [Math.max(...xs), my + (Math.max(...xs) - mx) * corr.value]
        ],
        lineStyle: { color: '#ef4444', width: 2, type: 'dashed' },
        markLine: {
          silent: true,
          symbol: 'none',
          label: { formatter: `相关系数 ${corr.value.toFixed(3)}`, fontSize: 11, color: '#ef4444' },
          lineStyle: { color: '#ef4444', type: 'dashed', opacity: 0 },
          data: [{ xAxis: mx }]
        }
      }
    ]
  })
}

function onResize() {
  chart?.resize()
}

onMounted(async () => {
  const res = await analysisApi.getScatter()
  data.value = res.data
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
.mb {
  margin-bottom: 16px;
}
.stat-card {
  margin-bottom: 0;
}
.tall {
  height: 460px;
}
</style>
