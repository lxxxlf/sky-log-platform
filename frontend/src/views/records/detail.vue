<template>
  <div v-loading="loading" class="detail-page page-container">
    <el-page-header content="记录详情" @back="$router.back()" style="margin-bottom: 16px" />

    <el-row :gutter="16">
      <el-col :xs="24" :md="14">
        <div class="panel-card">
          <el-image :src="record.imageUrl" fit="cover" class="hero-img" />
          <div class="hero-info">
            <div class="hero-tags">
              <el-tag size="small" :type="weatherTagType(record.weatherDesc)">{{ record.weatherDesc }}</el-tag>
              <el-tag v-for="t in record.tags" :key="t" size="small" effect="plain">{{ t }}</el-tag>
            </div>
            <h2 class="hero-title">{{ record.title }}</h2>
            <p class="hero-desc">{{ record.description }}</p>
            <div class="hero-meta">
              <span><el-icon><Clock /></el-icon> {{ record.shootTime }}</span>
              <span><el-icon><Location /></el-icon> {{ record.cityName }}（{{ record.latitude?.toFixed(4) }}, {{ record.longitude?.toFixed(4) }}）</span>
            </div>
          </div>
        </div>

        <div class="panel-card mt">
          <div class="panel-title"><span>云量结构分项</span></div>
          <div class="cloud-bars">
            <div v-for="c in cloudBars" :key="c.label" class="cb-row">
              <span class="cb-label">{{ c.label }}</span>
              <el-progress :percentage="c.value" :stroke-width="14" :color="c.color" />
              <span class="cb-val">{{ c.value }}%</span>
            </div>
          </div>
          <div class="sunset-explain">
            <div class="se-head">
              <span>晚霞出片指数</span>
              <b :style="{ color: scoreColor(record.sunsetScore) }">{{ record.sunsetScore }}</b>
            </div>
            <el-progress
              :percentage="record.sunsetScore"
              :stroke-width="16"
              :color="scoreColor(record.sunsetScore)"
              :show-text="false"
            />
            <p class="se-tip">{{ scoreTip(record.sunsetScore) }}</p>
          </div>
        </div>
      </el-col>

      <el-col :xs="24" :md="10">
        <div class="panel-card">
          <div class="panel-title"><span>气象数据快照</span><el-tag size="small" type="info" effect="plain">Open-Meteo</el-tag></div>
          <el-descriptions :column="1" border size="small">
            <el-descriptions-item label="拍摄时间">{{ record.shootTime }}</el-descriptions-item>
            <el-descriptions-item label="城市">{{ record.cityName }}</el-descriptions-item>
            <el-descriptions-item label="天气">{{ record.weatherDesc }}</el-descriptions-item>
            <el-descriptions-item label="气温">{{ record.temperature }} ℃</el-descriptions-item>
            <el-descriptions-item label="相对湿度">{{ record.humidity }} %</el-descriptions-item>
            <el-descriptions-item label="总云量">{{ record.cloudCover }} %</el-descriptions-item>
            <el-descriptions-item label="低云 / 中云 / 高云">
              {{ record.cloudLow }} / {{ record.cloudMid }} / {{ record.cloudHigh }} %
            </el-descriptions-item>
            <el-descriptions-item label="风速">{{ record.windSpeed }} km/h</el-descriptions-item>
            <el-descriptions-item label="能见度">{{ (record.visibility / 1000).toFixed(1) }} km</el-descriptions-item>
            <el-descriptions-item label="降水量">{{ record.precipitation }} mm</el-descriptions-item>
            <el-descriptions-item label="日出 / 日落">
              {{ (record.sunrise || '').slice(11, 16) }} / {{ (record.sunset || '').slice(11, 16) }}
            </el-descriptions-item>
            <el-descriptions-item label="坐标系统">{{ record.coordSystem }}</el-descriptions-item>
            <el-descriptions-item label="点赞 / 浏览">{{ record.likeCount }} / {{ record.viewCount }}</el-descriptions-item>
          </el-descriptions>
          <el-button class="mt" type="primary" :icon="MagicStick" @click="genCaption" :loading="aiLoading">
            AI 生成拍摄描述
          </el-button>
          <div v-if="caption" class="ai-caption">
            <div class="ac-head">
              <el-icon><Cpu /></el-icon> DeepSeek 生成
            </div>
            {{ caption }}
          </div>
        </div>

        <div class="panel-card mt">
          <div class="panel-title"><span>同地点其他记录</span></div>
          <div v-for="r in sameCity" :key="r.id" class="rel-item" @click="$router.push(`/records/${r.id}`)">
            <el-image :src="r.imageUrl" fit="cover" class="r-img" />
            <div class="r-info">
              <div class="r-title">{{ r.title }}</div>
              <div class="r-meta">{{ r.shootTime.slice(0, 10) }} · 云量 {{ r.cloudCover }}%</div>
            </div>
            <div class="r-score" :style="{ color: scoreColor(r.sunsetScore) }">{{ r.sunsetScore }}</div>
          </div>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { MagicStick, Clock, Location, Cpu } from '@element-plus/icons-vue'
import { recordApi, aiApi } from '@/api'

const route = useRoute()
const loading = ref(false)
const record = ref({})
const sameCity = ref([])
const caption = ref('')
const aiLoading = ref(false)

const cloudBars = computed(() => [
  { label: '低云', value: record.value.cloudLow || 0, color: '#94a3b8' },
  { label: '中云', value: record.value.cloudMid || 0, color: '#3b82f6' },
  { label: '高云', value: record.value.cloudHigh || 0, color: '#8b5cf6' }
])

function scoreColor(s) {
  if (s >= 80) return '#16a34a'
  if (s >= 60) return '#3b82f6'
  if (s >= 40) return '#f59e0b'
  return '#9ca3af'
}

function scoreTip(s) {
  if (s >= 80) return '中高层云配合极佳，日落时会被染成 vivid 的橙红色，属于典型出片条件。'
  if (s >= 60) return '云结构不错，日落时会有明显染色，值得带相机出门。'
  if (s >= 40) return '有一些云但层次不足，可以拍但效果有限。'
  return '云量条件不佳，建议改日再试。'
}

function weatherTagType(w) {
  return { 晴: 'warning', 多云: 'primary', 阴: 'info', 雨: 'success' }[w] || 'info'
}

async function genCaption() {
  aiLoading.value = true
  try {
    const res = await aiApi.generateCaption(record.value)
    caption.value = res.data.caption
  } finally {
    aiLoading.value = false
  }
}

onMounted(async () => {
  loading.value = true
  try {
    const res = await recordApi.getRecord(route.params.id)
    record.value = res.data
    const all = await recordApi.getRecords({ page: 1, size: 500 })
    sameCity.value = all.data.list
      .filter((r) => r.cityName === record.value.cityName && r.id !== record.value.id)
      .slice(0, 5)
  } finally {
    loading.value = false
  }
})
</script>

<style scoped lang="scss">
.mt {
  margin-top: 16px;
}

.hero-img {
  width: 100%;
  height: 360px;
  border-radius: var(--sk-radius);
  display: block;
}

.hero-info {
  padding-top: 14px;
}

.hero-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}

.hero-title {
  font-size: 20px;
  margin: 0 0 8px 0;
  font-weight: 600;
}

.hero-desc {
  font-size: 13px;
  color: var(--sk-text-secondary);
  line-height: 1.7;
  margin: 0 0 12px 0;
}

.hero-meta {
  display: flex;
  gap: 18px;
  font-size: 12px;
  color: var(--sk-text-secondary);
  flex-wrap: wrap;

  span {
    display: flex;
    align-items: center;
    gap: 4px;
  }
}

.cb-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;

  .cb-label {
    width: 34px;
    font-size: 13px;
    color: var(--sk-text-secondary);
  }

  .el-progress {
    flex: 1;
  }

  .cb-val {
    width: 44px;
    text-align: right;
    font-size: 13px;
    font-weight: 500;
  }
}

.sunset-explain {
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px dashed var(--sk-border);

  .se-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin-bottom: 8px;
    font-size: 13px;

    b {
      font-size: 24px;
    }
  }

  .se-tip {
    font-size: 12px;
    color: var(--sk-text-secondary);
    margin: 10px 0 0 0;
    line-height: 1.6;
  }
}

.ai-caption {
  margin-top: 12px;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 6px;
  padding: 12px;
  font-size: 13px;
  line-height: 1.7;
  color: #166534;

  .ac-head {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 12px;
    font-weight: 500;
    margin-bottom: 6px;
  }
}

.rel-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  cursor: pointer;

  &:hover .r-title {
    color: var(--sk-primary);
  }
}

.r-img {
  width: 52px;
  height: 38px;
  border-radius: 5px;
  flex-shrink: 0;
}

.r-info {
  flex: 1;
  min-width: 0;
}

.r-title {
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.r-meta {
  font-size: 11px;
  color: var(--sk-text-secondary);
  margin-top: 2px;
}

.r-score {
  font-size: 15px;
  font-weight: 600;
}
</style>
