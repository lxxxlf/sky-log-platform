<template>
  <div class="dashboard">
    <!-- T13：首页数据未就绪时先给骨架，避免空白闪屏 -->
    <el-skeleton v-if="pageLoading" animated :rows="8" class="page-skeleton" />
    <template v-else>
      <!-- 顶部欢迎条 -->
    <div class="welcome-bar">
      <div>
        <h2>{{ greeting }}，{{ userStore.nickname }} ☁</h2>
        <p>今天也是值得抬头看天的一天。当前共记录 {{ summary.totalRecords }} 张天空照片。</p>
      </div>
      <el-button type="primary" :icon="Plus" @click="router.push('/records')">记录新天空</el-button>
    </div>

    <!-- 统计卡片 -->
    <el-row :gutter="16" class="stat-row">
      <el-col v-for="s in stats" :key="s.label" :xs="12" :sm="12" :md="6">
        <div class="stat-card">
          <div class="stat-icon" :style="{ background: s.color }">
            <el-icon><component :is="s.icon" /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-label">{{ s.label }}</div>
            <div class="stat-value">{{ s.value }}</div>
            <div class="stat-sub">{{ s.sub }}</div>
          </div>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <!-- 云量趋势 -->
      <el-col :xs="24" :md="16">
        <div class="panel-card">
          <div class="panel-title">
            <span>近半年云量与气温趋势</span>
            <el-radio-group v-model="granularity" size="small" @change="loadTrend">
              <el-radio-button value="day">日</el-radio-button>
              <el-radio-button value="week">周</el-radio-button>
              <el-radio-button value="month">月</el-radio-button>
            </el-radio-group>
          </div>
          <div ref="trendRef" class="chart-box"></div>
        </div>
      </el-col>

      <!-- 阴晴占比 -->
      <el-col :xs="24" :md="8">
        <div class="panel-card">
          <div class="panel-title"><span>天气类型占比</span></div>
          <div ref="pieRef" class="chart-box"></div>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <!-- 今日出片提示 -->
      <el-col :xs="24" :md="8">
        <div class="panel-card forecast-card">
          <div class="panel-title"><span>晚霞出片预测</span><el-tag size="small" type="success">规则引擎</el-tag></div>
          <el-empty v-if="!forecastTop3.length" description="暂无晚霞预测" :image-size="60">
            <template #default>
              <el-button type="primary" link @click="router.push('/assistant')">去助手预测</el-button>
            </template>
          </el-empty>
          <template v-else>
            <div v-for="d in forecastTop3" :key="d.date" class="forecast-item">
              <div class="f-left">
                <div class="f-date">{{ d.date }}</div>
                <div class="f-city">{{ d.cityName }} · {{ d.weekday }}</div>
              </div>
              <div class="f-mid">
                <el-progress
                  :percentage="d.score"
                  :stroke-width="8"
                  :color="scoreColor(d.score)"
                  :show-text="false"
                />
                <div class="f-meta">云量 {{ d.cloudCover }}% · 风速 {{ d.windSpeed }}km/h</div>
              </div>
              <div class="f-score" :style="{ color: scoreColor(d.score) }">{{ d.score }}</div>
            </div>
            <el-button class="more-btn" type="primary" link @click="router.push('/assistant')">
              查看 7 天完整预测 →
            </el-button>
          </template>
        </div>
      </el-col>

      <!-- 最佳拍摄日 -->
      <el-col :xs="24" :md="8">
        <div class="panel-card">
          <div class="panel-title">
            <span>最佳拍摄日 Top 5</span>
            <el-button link type="primary" size="small" @click="router.push('/analysis/best')">全部</el-button>
          </div>
          <el-empty v-if="!bestTop5.length" description="暂无最佳拍摄日" :image-size="60">
            <template #default>
              <el-button type="primary" link @click="router.push('/records')">去记录天空</el-button>
            </template>
          </el-empty>
          <template v-else>
            <div v-for="(r, i) in bestTop5" :key="r.id" class="best-item" @click="goRecord(r.id)">
              <div class="b-rank" :class="'rank-' + (i + 1)">{{ i + 1 }}</div>
              <el-image :src="r.imageUrl" fit="cover" class="b-img" />
              <div class="b-info">
                <div class="b-title">{{ r.title }}</div>
                <div class="b-meta">{{ r.cityName }} · {{ r.shootTime.slice(0, 10) }} · {{ r.weatherDesc }}</div>
              </div>
              <div class="b-score">{{ r.sunsetScore }}</div>
            </div>
          </template>
        </div>
      </el-col>

      <!-- 最新记录 -->
      <el-col :xs="24" :md="8">
        <div class="panel-card">
          <div class="panel-title">
            <span>最新记录</span>
            <el-button link type="primary" size="small" @click="router.push('/records')">相册</el-button>
          </div>
          <el-empty v-if="!latestTop5.length" description="还没有天空记录" :image-size="60">
            <template #default>
              <el-button type="primary" link @click="router.push('/records')">去相册上传</el-button>
            </template>
          </el-empty>
          <template v-else>
            <div v-for="r in latestTop5" :key="r.id" class="latest-item" @click="goRecord(r.id)">
              <el-image :src="r.imageUrl" fit="cover" class="l-img" />
              <div class="l-info">
                <div class="l-title">{{ r.title }}</div>
                <div class="l-meta">{{ r.shootTime.slice(0, 16) }} · {{ r.cityName }}</div>
                <div class="l-tags">
                  <el-tag v-for="t in r.tags.slice(0, 2)" :key="t" size="small" effect="plain">{{ t }}</el-tag>
                </div>
              </div>
            </div>
          </template>
        </div>
      </el-col>
    </el-row>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import echarts from '@/utils/echarts'
import { Plus } from '@element-plus/icons-vue'
import { analysisApi, recordApi, aiApi, pointApi } from '@/api'
import { useUserStore } from '@/store/user'
import { bindChartResize } from '@/utils/chartResize'

const router = useRouter()
const userStore = useUserStore()
const granularity = ref('month')
const pageLoading = ref(true)
const summary = ref({})
const trend = ref([])
const pie = ref([])
const bestDays = ref([])
const latest = ref([])
const forecast = ref([])
const trendRef = ref()
const pieRef = ref()
let trendChart = null
let pieChart = null
let stopResizeWatch = null

const forecastTop3 = computed(() => forecast.value.slice(0, 3))
const bestTop5 = computed(() => bestDays.value.slice(0, 5))
const latestTop5 = computed(() => latest.value.slice(0, 5))

const greeting = computed(() => {
  const h = new Date().getHours()
  if (h < 6) return '凌晨好'
  if (h < 11) return '早上好'
  if (h < 14) return '中午好'
  if (h < 18) return '下午好'
  return '晚上好'
})

const stats = computed(() => [
  {
    label: '天空记录',
    value: summary.value.totalRecords || 0,
    sub: `覆盖 ${summary.value.cityCount || 0} 座城市`,
    icon: 'Picture',
    color: '#16a34a'
  },
  {
    label: '累计观察天数',
    value: summary.value.observeDays || 0,
    sub: `坚持记录中`,
    icon: 'Calendar',
    color: '#3b82f6'
  },
  {
    label: '平均云量',
    value: (summary.value.avgCloud || 0) + '%',
    sub: `最常拍 ${summary.value.favoriteWeather || '-'}`,
    icon: 'Cloudy',
    color: '#8b5cf6'
  },
  {
    label: '最高晚霞指数',
    value: summary.value.topScore || 0,
    sub: `平均 ${summary.value.avgScore || 0} 分`,
    icon: 'Sunny',
    color: '#f59e0b'
  }
])

function scoreColor(score) {
  if (score >= 80) return '#16a34a'
  if (score >= 60) return '#3b82f6'
  if (score >= 40) return '#f59e0b'
  return '#9ca3af'
}

async function loadTrend() {
  const res = await analysisApi.getCloudTrend({ granularity: granularity.value })
  trend.value = res.data
  renderTrend()
}

function renderTrend() {
  if (!trendRef.value) return
  if (!trendChart) trendChart = echarts.init(trendRef.value)
  trendChart.setOption({
    tooltip: { trigger: 'axis' },
    legend: { data: ['云量', '气温', '湿度'], bottom: 0 },
    grid: { left: 40, right: 40, top: 30, bottom: 40 },
    xAxis: { type: 'category', data: trend.value.map((i) => i.date) },
    yAxis: [
      { type: 'value', name: '云量 %', min: 0, max: 100 },
      { type: 'value', name: '温度 ℃' }
    ],
    series: [
      {
        name: '云量',
        type: 'line',
        smooth: true,
        data: trend.value.map((i) => i.cloudCover),
        areaStyle: { color: 'rgba(22,163,74,0.12)' },
        itemStyle: { color: '#16a34a' },
        lineStyle: { width: 2 }
      },
      {
        name: '气温',
        type: 'line',
        yAxisIndex: 1,
        smooth: true,
        data: trend.value.map((i) => i.temperature),
        itemStyle: { color: '#f59e0b' }
      },
      {
        name: '湿度',
        type: 'line',
        smooth: true,
        data: trend.value.map((i) => i.humidity),
        itemStyle: { color: '#3b82f6' }
      }
    ]
  })
}

function renderPie() {
  if (!pieRef.value) return
  if (!pieChart) pieChart = echarts.init(pieRef.value)
  const colors = { 晴: '#f59e0b', 多云: '#3b82f6', 阴: '#94a3b8', 雨: '#64748b' }
  pieChart.setOption({
    tooltip: { trigger: 'item', formatter: '{b}: {c} 张 ({d}%)' },
    legend: { bottom: 0, itemWidth: 10, itemHeight: 10 },
    series: [
      {
        type: 'pie',
        radius: ['42%', '66%'],
        center: ['50%', '44%'],
        avoidLabelOverlap: true,
        itemStyle: { borderRadius: 4, borderColor: '#fff', borderWidth: 2 },
        label: { show: true, formatter: '{b}\n{d}%', fontSize: 12 },
        data: pie.value.map((i) => ({ ...i, itemStyle: { color: colors[i.name] || '#94a3b8' } }))
      }
    ]
  })
}

function goRecord(id) {
  router.push(`/records/${id}`)
}

function onResize() {
  trendChart?.resize()
  pieChart?.resize()
}

onMounted(async () => {
  // 用 allSettled 而不是 all：任一卡片接口抖动只影响它自己，
  // 不再出现「一个请求失败整页数据全空、只弹系统繁忙」
  const [s, p, b, l, pts] = await Promise.allSettled([
    analysisApi.getSummary(),
    analysisApi.getWeatherPie(),
    analysisApi.getBestDays(5),
    recordApi.getRecords({ page: 1, size: 5 }),
    pointApi.getPoints()
  ])
  if (s.status === 'fulfilled') summary.value = s.value.data
  if (p.status === 'fulfilled') pie.value = p.value.data
  if (b.status === 'fulfilled') bestDays.value = b.value.data
  if (l.status === 'fulfilled') latest.value = l.value.data.list

  // 先切出骨架再拉较慢的天气预报，避免整页被单个卡片阻塞
  pageLoading.value = false
  await nextTick()

  // 晚霞预测优先用用户的默认拍摄点坐标；没有点位时不传坐标，
  // 后端会退到配置的默认城市（不会再 500）
  const points = pts.status === 'fulfilled' ? (pts.value.data || []) : []
  const defPoint = points.find((x) => x.isDefault) || points[0]
  const coords = defPoint
    ? { lat: defPoint.latitude, lon: defPoint.longitude }
    : undefined
  try {
    const f = await aiApi.getSunsetForecast(coords)
    forecast.value = f.data
  } catch (e) {
    // 预测只是概览卡片之一，失败就留空，不影响其他模块
    forecast.value = []
  }

  // 图表容器此时已挂载，可以安全 init
  await loadTrend()
  renderPie()
  stopResizeWatch = bindChartResize(
    () => [trendChart, pieChart],
    () => [trendRef.value, pieRef.value]
  )
  window.addEventListener('resize', onResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  stopResizeWatch?.()
  trendChart?.dispose()
  pieChart?.dispose()
})
</script>

<style scoped lang="scss">
.dashboard {
  padding: 16px;
}

.page-skeleton {
  background: #fff;
  border: 1px solid var(--sk-border);
  border-radius: var(--sk-radius);
  padding: 20px;
}

.welcome-bar {
  background: linear-gradient(120deg, #16a34a, #3b9d6b);
  border-radius: var(--sk-radius);
  padding: 20px 24px;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;

  h2 {
    margin: 0 0 6px 0;
    font-size: 20px;
    font-weight: 600;
  }

  p {
    margin: 0;
    opacity: 0.88;
    font-size: 13px;
  }
}

.stat-row {
  margin-bottom: 16px;
}

.stat-card {
  margin-bottom: 16px;
}

.forecast-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px dashed var(--sk-border);

  &:last-of-type {
    border-bottom: none;
  }
}

.f-left {
  width: 92px;
  flex-shrink: 0;
}

.f-date {
  font-size: 14px;
  font-weight: 500;
}

.f-city {
  font-size: 12px;
  color: var(--sk-text-secondary);
  margin-top: 2px;
}

.f-mid {
  flex: 1;
  min-width: 0;
}

.f-meta {
  font-size: 11px;
  color: var(--sk-text-secondary);
  margin-top: 5px;
}

.f-score {
  font-size: 22px;
  font-weight: 600;
  width: 40px;
  text-align: right;
}

.more-btn {
  margin-top: 12px;
  width: 100%;
}

.best-item,
.latest-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  cursor: pointer;
  border-radius: 6px;
  transition: background 0.15s;

  &:hover {
    background: #f7faf8;
  }
}

.b-rank {
  width: 20px;
  text-align: center;
  font-size: 13px;
  font-weight: 600;
  color: #9ca3af;
  flex-shrink: 0;

  &.rank-1 {
    color: #f59e0b;
  }
  &.rank-2 {
    color: #94a3b8;
  }
  &.rank-3 {
    color: #b45309;
  }
}

.b-img {
  width: 46px;
  height: 34px;
  border-radius: 5px;
  flex-shrink: 0;
}

.b-info {
  flex: 1;
  min-width: 0;
}

.b-title,
.l-title {
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.b-meta,
.l-meta {
  font-size: 11px;
  color: var(--sk-text-secondary);
  margin-top: 2px;
}

.b-score {
  font-size: 16px;
  font-weight: 600;
  color: var(--sk-primary);
}

.l-img {
  width: 52px;
  height: 40px;
  border-radius: 5px;
  flex-shrink: 0;
}

.l-tags {
  margin-top: 4px;
  display: flex;
  gap: 4px;
}
</style>
