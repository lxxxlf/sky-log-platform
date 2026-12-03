<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">阴晴占比分析</h2>
        <p class="page-desc">统计各天气类型占比，以及不同时段的拍摄分布</p>
      </div>
    </div>

    <el-row :gutter="16">
      <el-col :xs="24" :md="10">
        <div class="panel-card">
          <div class="panel-title"><span>天气类型占比</span></div>
          <div ref="pieRef" class="chart-box"></div>
        </div>
      </el-col>
      <el-col :xs="24" :md="14">
        <div class="panel-card">
          <div class="panel-title"><span>各类型平均晚霞指数</span></div>
          <div ref="scoreRef" class="chart-box"></div>
        </div>
      </el-col>
    </el-row>

    <div class="panel-card mt">
      <div class="panel-title"><span>拍摄时段分布（按小时）</span></div>
      <div ref="hourRef" class="chart-box"></div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import echarts from '@/utils/echarts'
import { recordApi, analysisApi } from '@/api'
import { bindChartResize } from '@/utils/chartResize'

const pieRef = ref()
const scoreRef = ref()
const hourRef = ref()
let pie = null
let score = null
let hour = null
let stopResizeWatch = null

const COLORS = { 晴: '#f59e0b', 多云: '#3b82f6', 阴: '#94a3b8', 雨: '#64748b' }

async function load() {
  const [p, all] = await Promise.all([
    analysisApi.getWeatherPie(),
    recordApi.getRecords({ page: 1, size: 500 })
  ])
  const list = all.data.list

  pie = echarts.init(pieRef.value)
  pie.setOption({
    tooltip: { trigger: 'item', formatter: '{b}: {c} 张 ({d}%)' },
    legend: { bottom: 0, itemWidth: 10, itemHeight: 10 },
    series: [
      {
        type: 'pie',
        radius: ['40%', '66%'],
        center: ['50%', '43%'],
        itemStyle: { borderRadius: 4, borderColor: '#fff', borderWidth: 2 },
        label: { formatter: '{b}\n{c} 张', fontSize: 12 },
        data: p.data.map((i) => ({ ...i, itemStyle: { color: COLORS[i.name] } }))
      }
    ]
  })

  const byType = {}
  list.forEach((r) => {
    if (!byType[r.weatherDesc]) byType[r.weatherDesc] = { sum: 0, n: 0 }
    byType[r.weatherDesc].sum += r.sunsetScore
    byType[r.weatherDesc].n++
  })
  const types = Object.keys(byType)
  score = echarts.init(scoreRef.value)
  score.setOption({
    tooltip: { trigger: 'axis' },
    grid: { left: 50, right: 24, top: 24, bottom: 34 },
    xAxis: { type: 'category', data: types },
    yAxis: { type: 'value', max: 100, name: '平均指数' },
    series: [
      {
        type: 'bar',
        barWidth: '46%',
        data: types.map((t) => Math.round(byType[t].sum / byType[t].n)),
        itemStyle: { borderRadius: [4, 4, 0, 0] },
        color: (p) => COLORS[types[p.dataIndex]]
      }
    ]
  })

  const hours = Array.from({ length: 12 }, (_, i) => ({ h: i + 10, n: 0, score: 0 }))
  list.forEach((r) => {
    const h = Number(r.shootTime.slice(11, 13))
    const idx = Math.max(0, Math.min(11, h - 10))
    hours[idx].n++
    hours[idx].score += r.sunsetScore
  })
  hour = echarts.init(hourRef.value)
  hour.setOption({
    tooltip: { trigger: 'axis' },
    legend: { data: ['记录数', '平均出片指数'], bottom: 0 },
    grid: { left: 46, right: 46, top: 30, bottom: 42 },
    xAxis: { type: 'category', data: hours.map((i) => i.h + '时') },
    yAxis: [
      { type: 'value', name: '记录数' },
      { type: 'value', name: '指数', max: 100 }
    ],
    series: [
      {
        name: '记录数',
        type: 'bar',
        data: hours.map((i) => i.n),
        barWidth: '46%',
        itemStyle: { color: '#93c5fd', borderRadius: [4, 4, 0, 0] }
      },
      {
        name: '平均出片指数',
        type: 'line',
        yAxisIndex: 1,
        smooth: true,
        data: hours.map((i) => (i.n ? Math.round(i.score / i.n) : 0)),
        itemStyle: { color: '#16a34a' }
      }
    ]
  })
}

function onResize() {
  pie?.resize()
  score?.resize()
  hour?.resize()
}

onMounted(async () => {
  await load()
  stopResizeWatch = bindChartResize(
    () => [pie, score, hour],
    () => [pieRef.value, scoreRef.value, hourRef.value]
  )
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  stopResizeWatch?.()
  pie?.dispose()
  score?.dispose()
  hour?.dispose()
})
</script>

<style scoped>
.mt {
  margin-top: 16px;
}
</style>
