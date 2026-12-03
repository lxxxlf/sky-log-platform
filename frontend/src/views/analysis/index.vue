<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">云量与气温趋势</h2>
        <p class="page-desc">按时间粒度聚合，展示长期云量、气温、湿度变化</p>
      </div>
      <el-radio-group v-model="granularity" @change="load">
        <el-radio-button value="day">按日</el-radio-button>
        <el-radio-button value="week">按周</el-radio-button>
        <el-radio-button value="month">按月</el-radio-button>
      </el-radio-group>
    </div>

    <div class="panel-card">
      <div class="panel-title">
        <span>{{ granularityLabel }}趋势（共 {{ data.length }} 个数据点）</span>
      </div>
      <div ref="chartRef" class="chart-box tall"></div>
    </div>

    <div class="panel-card mt">
      <div class="panel-title"><span>分月平均云量对比</span></div>
      <div ref="barRef" class="chart-box"></div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import echarts from '@/utils/echarts'
import { analysisApi } from '@/api'
import { bindChartResize } from '@/utils/chartResize'

const granularity = ref('month')
const data = ref([])
const chartRef = ref()
const barRef = ref()
let chart = null
let bar = null
let stopResizeWatch = null

const granularityLabel = computed(
  () => ({ day: '每日', week: '每周', month: '每月' })[granularity.value]
)

async function load() {
  const res = await analysisApi.getCloudTrend({ granularity: granularity.value })
  data.value = res.data
  render()
  renderBar()
}

function render() {
  chart = echarts.init(chartRef.value)
  chart.setOption({
    tooltip: { trigger: 'axis' },
    legend: { data: ['云量', '气温', '湿度'], bottom: 0 },
    grid: { left: 45, right: 48, top: 30, bottom: 40 },
    dataZoom: [{ type: 'inside' }, { type: 'slider', height: 18, bottom: 6 }],
    xAxis: { type: 'category', data: data.value.map((i) => i.date) },
    yAxis: [
      { type: 'value', name: '云量 %', min: 0, max: 100 },
      { type: 'value', name: '气温 ℃' }
    ],
    series: [
      {
        name: '云量',
        type: 'line',
        smooth: true,
        data: data.value.map((i) => i.cloudCover),
        areaStyle: { color: 'rgba(22,163,74,0.14)' },
        itemStyle: { color: '#16a34a' },
        lineStyle: { width: 2 }
      },
      {
        name: '气温',
        type: 'line',
        yAxisIndex: 1,
        smooth: true,
        data: data.value.map((i) => i.temperature),
        itemStyle: { color: '#f59e0b' }
      },
      {
        name: '湿度',
        type: 'line',
        smooth: true,
        data: data.value.map((i) => i.humidity),
        itemStyle: { color: '#3b82f6' }
      }
    ]
  })
}

function renderBar() {
  const byMonth = {}
  data.value.forEach((d) => {
    const m = d.date.slice(5, 7)
    if (!byMonth[m]) byMonth[m] = { sum: 0, n: 0 }
    byMonth[m].sum += d.cloudCover
    byMonth[m].n++
  })
  const months = Object.keys(byMonth).sort()
  bar = echarts.init(barRef.value)
  bar.setOption({
    tooltip: { trigger: 'axis' },
    grid: { left: 45, right: 20, top: 24, bottom: 32 },
    xAxis: { type: 'category', data: months.map((m) => m + '月') },
    yAxis: { type: 'value', max: 100, name: '云量 %' },
    series: [
      {
        type: 'bar',
        barWidth: '42%',
        data: months.map((m) => Math.round(byMonth[m].sum / byMonth[m].n)),
        itemStyle: {
          borderRadius: [4, 4, 0, 0],
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#4ade80' },
            { offset: 1, color: '#16a34a' }
          ])
        }
      }
    ]
  })
}

function onResize() {
  chart?.resize()
  bar?.resize()
}

onMounted(async () => {
  await load()
  stopResizeWatch = bindChartResize(
    () => [chart, bar],
    () => [chartRef.value, barRef.value]
  )
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  stopResizeWatch?.()
  chart?.dispose()
  bar?.dispose()
})
</script>

<style scoped>
.tall {
  height: 420px;
}
.mt {
  margin-top: 16px;
}
</style>
