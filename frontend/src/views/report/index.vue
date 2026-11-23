<template>
  <div class="page-container">
    <div class="report-wrap" v-loading="loading">
      <div class="report-hero">
        <div class="rh-year">{{ data.year }}</div>
        <div class="rh-title">我的年度天空报告</div>
        <div class="rh-sub">这一年，你抬头看了 {{ data.totalRecords }} 次天空</div>
      </div>

      <div class="report-body">
        <div class="rb-stats">
          <div class="rbs-item">
            <div class="rbs-num">{{ data.totalRecords }}</div>
            <div class="rbs-label">张天空照片</div>
          </div>
          <div class="rbs-item">
            <div class="rbs-num">{{ data.observeDays }}</div>
            <div class="rbs-label">天有记录</div>
          </div>
          <div class="rbs-item">
            <div class="rbs-num">{{ data.cities }}</div>
            <div class="rbs-label">座城市</div>
          </div>
          <div class="rbs-item">
            <div class="rbs-num">{{ data.longestStreak }}</div>
            <div class="rbs-label">天最长连续</div>
          </div>
        </div>

        <div class="rb-section">
          <h3>第一次记录</h3>
          <div v-if="data.firstRecord" class="story-card">
            <div class="sc-date">{{ data.firstRecord.date }}</div>
            <div class="sc-text">
              在 <b>{{ data.firstRecord.city }}</b>，你留下了第一条天空记录——《{{ data.firstRecord.title }}》。
              从这一天起，看天空变成了一件有记录的事。
            </div>
          </div>
        </div>

        <div class="rb-section">
          <h3>最出片的一天</h3>
          <div v-if="data.bestRecord" class="story-card highlight">
            <div class="sc-date">{{ data.bestRecord.date }}</div>
            <div class="sc-text">
              {{ data.bestRecord.city }} 的那次天空，拿到了全年最高分
              <b class="big">{{ data.bestRecord.score }}</b> 分——《{{ data.bestRecord.title }}》。
              这是属于你的年度最佳光线。
            </div>
          </div>
        </div>

        <div class="rb-section">
          <h3>你的天空关键词</h3>
          <div class="tag-cloud">
            <span
              v-for="(t, i) in data.topTags"
              :key="t.name"
              class="kw"
              :style="tagStyle(i)"
            >
              {{ t.name }}
              <small>{{ t.count }}</small>
            </span>
          </div>
        </div>

        <div class="rb-section">
          <h3>这一年的天空</h3>
          <div class="fact-grid">
            <div class="fact">
              <span class="f-label">最常拍的天气</span>
              <span class="f-value">{{ data.favoriteWeather?.name || '-' }}</span>
            </div>
            <div class="fact">
              <span class="f-label">最活跃的月份</span>
              <span class="f-value">{{ data.peakMonth ? data.peakMonth.month + ' 月' : '-' }}</span>
            </div>
            <div class="fact">
              <span class="f-label">全年平均云量</span>
              <span class="f-value">{{ data.avgCloud }}%</span>
            </div>
          </div>
        </div>

        <div class="rb-section">
          <h3>AI 年度点评</h3>
          <el-alert
            v-if="aiText"
            type="success"
            :closable="false"
            show-icon
            :title="aiEngine === 'deepseek' ? 'DeepSeek 生成' : '模板文案（未接入大模型）'"
          >
            {{ aiText }}
          </el-alert>
          <el-button type="primary" :icon="MagicStick" :loading="aiLoading" @click="genReport">
            生成年度点评
          </el-button>
        </div>

        <div class="rb-footer">
          <el-button type="primary" :icon="Download" :loading="exporting" @click="exportCard">导出年度长图</el-button>
          <el-button :icon="Printer" @click="print">打印报告</el-button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { MagicStick, Download, Printer } from '@element-plus/icons-vue'
import { analysisApi, aiApi } from '@/api'
import { downloadReportImage } from '@/utils/reportCanvas'

const loading = ref(false)
const aiLoading = ref(false)
const exporting = ref(false)
const aiText = ref('')
const aiEngine = ref('template')
const data = reactive({})

function tagStyle(i) {
  const sizes = [26, 22, 19, 17, 15]
  const colors = ['#16a34a', '#3b82f6', '#8b5cf6', '#f59e0b', '#ef4444']
  return { fontSize: sizes[i] + 'px', color: colors[i], fontWeight: '500' }
}

async function genReport() {
  aiLoading.value = true
  try {
    const res = await aiApi.chat(`请点评我的 ${data.year} 年天空报告：拍了 ${data.totalRecords} 张，覆盖 ${data.cities} 座城市，最长连续 ${data.longestStreak} 天，最常拍${data.favoriteWeather?.name}，平均云量 ${data.avgCloud}%，年度最高出片指数 ${data.bestRecord?.score} 分。`)
    aiText.value = res.data.content
    aiEngine.value = res.data.engine === 'deepseek' ? 'deepseek' : 'template'
  } finally {
    aiLoading.value = false
  }
}

async function exportCard() {
  exporting.value = true
  try {
    // 同域封面图（demo 目录随前端发布），避免 canvas 跨域污染
    await downloadReportImage({
      ...data,
      coverUrl: '/demo/sky-12.webp',
      shareUrl: window.location.origin + window.location.pathname
    })
    ElMessage.success('年度长图已导出')
  } catch (err) {
    ElMessage.error(err?.message || '导出失败，请重试')
  } finally {
    exporting.value = false
  }
}

function print() {
  window.print()
}

onMounted(async () => {
  loading.value = true
  try {
    // 默认看当前自然年的报告，避免跨年后页面空白
    const res = await analysisApi.getAnnualReport(String(new Date().getFullYear()))
    Object.assign(data, res.data)
  } finally {
    loading.value = false
  }
})
</script>

<style scoped lang="scss">
.report-wrap {
  max-width: 760px;
  margin: 0 auto;
  background: #fff;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 2px 16px rgba(0, 0, 0, 0.05);
}

.report-hero {
  background: linear-gradient(140deg, #1e3a5f, #2d6a8f 60%, #4a9fa8);
  color: #fff;
  padding: 46px 32px;
  text-align: center;
}

.rh-year {
  font-size: 60px;
  font-weight: 200;
  line-height: 1;
  opacity: 0.5;
}

.rh-title {
  font-size: 26px;
  font-weight: 600;
  margin: 12px 0 8px 0;
}

.rh-sub {
  font-size: 14px;
  opacity: 0.85;
}

.report-body {
  padding: 32px;
}

.rb-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 32px;
}

.rbs-item {
  text-align: center;
  padding: 16px 8px;
  background: #f7faf8;
  border-radius: 8px;

  .rbs-num {
    font-size: 28px;
    font-weight: 600;
    color: var(--sk-primary);
    line-height: 1.1;
  }

  .rbs-label {
    font-size: 12px;
    color: var(--sk-text-secondary);
    margin-top: 5px;
  }
}

.rb-section {
  margin-bottom: 30px;

  h3 {
    font-size: 16px;
    margin: 0 0 12px 0;
    padding-left: 10px;
    border-left: 3px solid var(--sk-primary);
  }
}

.story-card {
  background: #f9fafb;
  border-radius: 8px;
  padding: 16px 18px;

  &.highlight {
    background: linear-gradient(120deg, #fff7ed, #fef3c7);
  }

  .sc-date {
    font-size: 12px;
    color: var(--sk-text-secondary);
    margin-bottom: 6px;
  }

  .sc-text {
    font-size: 14px;
    line-height: 1.8;

    .big {
      font-size: 20px;
      color: #ea580c;
      margin: 0 3px;
    }
  }
}

.tag-cloud {
  display: flex;
  align-items: baseline;
  gap: 14px;
  flex-wrap: wrap;
  padding: 10px 0;
}

.kw {
  small {
    font-size: 11px;
    opacity: 0.6;
    margin-left: 3px;
  }
}

.fact-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.fact {
  background: #f7faf8;
  border-radius: 8px;
  padding: 14px;
  text-align: center;
}

.f-label {
  display: block;
  font-size: 12px;
  color: var(--sk-text-secondary);
  margin-bottom: 6px;
}

.f-value {
  font-size: 18px;
  font-weight: 600;
}

.rb-footer {
  display: flex;
  gap: 12px;
  justify-content: center;
  padding-top: 20px;
  border-top: 1px dashed var(--sk-border);
}

@media print {
  .page-container {
    padding: 0;
  }
}
</style>
