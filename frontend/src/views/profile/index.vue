<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">个人中心</h2>
        <p class="page-desc">管理资料、账号安全、收藏与我的统计</p>
      </div>
    </div>

    <el-tabs v-model="tab">
      <!-- 资料 -->
      <el-tab-pane label="基本资料" name="profile">
        <div class="tab-wrap">
          <div class="profile-head">
            <el-avatar :size="72" :src="userStore.user?.avatar" class="pa-avatar">
              {{ userStore.nickname.charAt(0) }}
            </el-avatar>
            <div>
              <div class="ph-name">{{ userStore.nickname }}</div>
              <div class="ph-role">
                <el-tag size="small" :type="userStore.isAdmin ? 'danger' : 'success'" effect="plain">
                  {{ userStore.isAdmin ? '管理员' : '普通用户' }}
                </el-tag>
              </div>
            </div>
          </div>
          <el-form label-width="90px" style="max-width: 460px; margin-top: 20px">
            <el-form-item label="昵称"><el-input v-model="form.nickname" /></el-form-item>
            <el-form-item label="用户名"><el-input :model-value="userStore.user?.username" disabled /></el-form-item>
            <el-form-item label="邮箱"><el-input v-model="form.email" /></el-form-item>
            <el-form-item label="简介">
              <el-input v-model="form.bio" type="textarea" :rows="3" placeholder="介绍一下你自己" />
            </el-form-item>
            <el-button type="primary" @click="save">保存修改</el-button>
          </el-form>
        </div>
      </el-tab-pane>

      <!-- 安全 -->
      <el-tab-pane label="账号安全" name="security">
        <div class="tab-wrap">
          <el-form label-width="90px" style="max-width: 460px">
            <el-form-item label="原密码"><el-input v-model="pwd.old" type="password" show-password /></el-form-item>
            <el-form-item label="新密码"><el-input v-model="pwd.nw" type="password" show-password placeholder="至少 6 位" /></el-form-item>
            <el-form-item label="确认密码"><el-input v-model="pwd.cf" type="password" show-password /></el-form-item>
            <el-button type="primary" @click="changePwd">修改密码</el-button>
          </el-form>
        </div>
      </el-tab-pane>

      <!-- 统计 -->
      <el-tab-pane label="我的统计" name="stats">
        <div class="tab-wrap">
          <el-row :gutter="16">
            <el-col v-for="s in statCards" :key="s.label" :xs="12" :sm="8" :md="4">
              <div class="stat-card">
                <div class="stat-icon" :style="{ background: s.color }">
                  <el-icon><component :is="s.icon" /></el-icon>
                </div>
                <div class="stat-info">
                  <div class="stat-label">{{ s.label }}</div>
                  <div class="stat-value" style="font-size: 20px">{{ s.value }}</div>
                </div>
              </div>
            </el-col>
          </el-row>

          <div class="panel-card mt">
            <div class="panel-title"><span>我的云量分布</span></div>
            <div ref="chartRef" class="chart-box"></div>
          </div>
        </div>
      </el-tab-pane>

      <!-- 收藏 -->
      <el-tab-pane label="我的收藏" name="favorite">
        <div class="tab-wrap">
          <div class="fav-grid">
            <div v-for="r in favorites" :key="r.id" class="fav-card" @click="$router.push(`/records/${r.id}`)">
              <el-image :src="r.imageUrl" fit="cover" class="fc-img" />
              <div class="fc-body">
                <div class="fc-title">{{ r.title }}</div>
                <div class="fc-meta">{{ r.cityName }} · {{ r.shootTime.slice(0, 10) }}</div>
              </div>
            </div>
          </div>
          <el-empty v-if="!favorites.length" description="还没有收藏，去广场逛逛吧" />
        </div>
      </el-tab-pane>

      <!-- 日志 -->
      <el-tab-pane label="操作日志" name="log">
        <div class="tab-wrap">
          <el-table class="mobile-table profile-log-table" :data="logs" size="small" style="width: 100%">
            <el-table-column label="时间" width="170">
              <template #default="{ row }">{{ row.time }}</template>
            </el-table-column>
            <el-table-column prop="operation" label="操作" min-width="150" />
            <el-table-column prop="detail" label="详情" min-width="220" />
            <el-table-column prop="ip" label="IP 地址" width="140" />
          </el-table>
        </div>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import echarts from '@/utils/echarts'
import { analysisApi, recordApi } from '@/api'
import { useUserStore } from '@/store/user'
import { bindChartResize } from '@/utils/chartResize'

const router = useRouter()
const userStore = useUserStore()
const tab = ref('profile')
const summary = ref({})
const favorites = ref([])
const chartRef = ref()
let chart = null
let stopResizeWatch = null

const form = reactive({ nickname: '', email: '', bio: '' })
const pwd = reactive({ old: '', nw: '', cf: '' })

const logs = [
  { time: '2026-09-30 19:24:11', operation: '新增记录', detail: '《晚霞烧透了半边天》', ip: '127.0.0.1' },
  { time: '2026-09-28 06:12:03', operation: '登录系统', detail: '用户名登录成功', ip: '127.0.0.1' },
  { time: '2026-09-26 18:40:55', operation: '导出卡片', detail: '分享中心生成天空卡片', ip: '127.0.0.1' },
  { time: '2026-09-21 17:08:32', operation: '修改资料', detail: '更新个人简介', ip: '127.0.0.1' }
]

const statCards = computed(() => [
  { label: '天空记录', value: summary.value.totalRecords || 0, icon: 'Picture', color: '#16a34a' },
  { label: '观察天数', value: summary.value.observeDays || 0, icon: 'Calendar', color: '#3b82f6' },
  { label: '覆盖城市', value: summary.value.cityCount || 0, icon: 'Location', color: '#8b5cf6' },
  { label: '平均云量', value: (summary.value.avgCloud || 0) + '%', icon: 'Cloudy', color: '#0ea5e9' },
  { label: '最高指数', value: summary.value.topScore || 0, icon: 'Sunny', color: '#f59e0b' },
  { label: '最常拍', value: summary.value.favoriteWeather || '-', icon: 'Star', color: '#ef4444' }
])

function save() {
  ElMessage.success('资料已保存')
}

function changePwd() {
  if (pwd.nw.length < 6) return ElMessage.warning('新密码至少 6 位')
  if (pwd.nw !== pwd.cf) return ElMessage.warning('两次密码不一致')
  ElMessage.success('密码修改成功')
}

async function renderChart() {
  if (!chartRef.value) return
  const res = await recordApi.getRecords({ page: 1, size: 500 })
  favorites.value = res.data.list.slice(0, 8)
  const buckets = { '0-20%': 0, '20-40%': 0, '40-60%': 0, '60-80%': 0, '80-100%': 0 }
  res.data.list.forEach((r) => {
    const k = `${Math.floor(r.cloudCover / 20) * 20}-${Math.floor(r.cloudCover / 20) * 20 + 20}%`
    if (buckets[k] !== undefined) buckets[k]++
  })
  chart = echarts.init(chartRef.value)
  chart.setOption({
    tooltip: { trigger: 'axis' },
    grid: { left: 50, right: 24, top: 24, bottom: 34 },
    xAxis: { type: 'category', data: Object.keys(buckets) },
    yAxis: { type: 'value', name: '记录数' },
    series: [
      {
        type: 'bar',
        data: Object.values(buckets),
        barWidth: '50%',
        itemStyle: {
          borderRadius: [4, 4, 0, 0],
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#7dd3a0' },
            { offset: 1, color: '#16a34a' }
          ])
        }
      }
    ]
  })
}

onMounted(async () => {
  form.nickname = userStore.nickname
  form.email = userStore.user?.email || ''
  form.bio = userStore.user?.bio || ''
  const res = await analysisApi.getSummary()
  summary.value = res.data
  renderChart()
  stopResizeWatch = bindChartResize(
    () => [chart],
    () => [chartRef.value]
  )
})

onBeforeUnmount(() => {
  stopResizeWatch?.()
  chart?.dispose()
})
</script>

<style scoped lang="scss">
.tab-wrap {
  padding: 18px 4px;
  max-width: 900px;
}

.profile-head {
  display: flex;
  align-items: center;
  gap: 16px;
  padding-bottom: 18px;
  border-bottom: 1px dashed var(--sk-border);
}

.pa-avatar {
  background: #dcfce7;
  color: #16a34a;
  font-size: 28px;
}

.ph-name {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 6px;
}

.stat-card {
  margin-bottom: 16px;
}

.mt {
  margin-top: 8px;
}

.fav-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 14px;
}

.fav-card {
  border: 1px solid var(--sk-border);
  border-radius: var(--sk-radius);
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.15s;

  &:hover {
    transform: translateY(-2px);
  }
}

.fc-img {
  width: 100%;
  height: 130px;
  display: block;
}

.fc-body {
  padding: 10px 12px;

  .fc-title {
    font-size: 13px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .fc-meta {
    font-size: 11px;
    color: var(--sk-text-secondary);
    margin-top: 3px;
  }
}

@media (max-width: 768px) {
  :deep(.profile-log-table) {
    td:nth-child(1)::before { content: '时间'; }
    td:nth-child(2)::before { content: '操作'; }
    td:nth-child(3)::before { content: '详情'; }
    td:nth-child(4)::before { content: 'IP 地址'; }
  }
}
</style>
