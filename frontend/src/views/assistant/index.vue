<template>
  <div class="assistant-page">
    <div class="as-left">
      <div class="forecast-card">
        <div class="fc-head">
          <div>
            <h3>未来 7 天晚霞概率</h3>
            <p>规则引擎计算 · 离线可用</p>
          </div>
          <el-tag size="small" type="success" effect="plain">AI 预测</el-tag>
        </div>

        <div v-for="d in forecast" :key="d.date" class="fc-item" :class="{ today: d.date === forecast[0]?.date }">
          <div class="fci-date">
            <b>{{ d.date }}</b>
            <span>{{ d.weekday }}</span>
          </div>
          <div class="fci-city">{{ d.cityName }}</div>
          <div class="fci-bar">
            <div class="fci-track">
              <div class="fci-fill" :style="{ width: d.score + '%', background: scoreColor(d.score) }" />
            </div>
            <div class="fci-meta">
              低{{ d.cloudLow }} 中{{ d.cloudMid }} 高{{ d.cloudHigh }} · 雨{{ d.precipitation }}mm · 风{{ d.windSpeed }}km/h
            </div>
          </div>
          <div class="fci-score" :style="{ color: scoreColor(d.score) }">
            {{ d.score }}
            <small>{{ d.level }}</small>
          </div>
          <div class="fci-sunset">日落 {{ d.sunsetTime.split(' ')[1] }}</div>
        </div>

        <el-alert
          type="info"
          :closable="false"
          style="margin-top: 12px"
          title="指数由云量分项、降水量、风速、能见度四项加权计算；接入 Open-Meteo 实时预报后数据来源为真实预报"
        />
      </div>
    </div>

    <div class="as-right">
      <div class="chat-box">
        <div class="chat-head">
          <div class="ch-title">
            <el-icon><MagicStick /></el-icon>
            天空助手
          </div>
          <el-tag
            size="small"
            :type="chatEngine === 'deepseek' ? 'success' : 'warning'"
            effect="plain"
          >
            {{ engineLabel }}
          </el-tag>
        </div>

        <div v-if="chatFallback" class="fallback-tip">
          当前为规则引擎回复（DeepSeek 未配置、超时或上游异常），答案由本地规则生成。
        </div>

        <div class="chat-body" ref="chatBody">
          <div v-for="(m, i) in messages" :key="i" class="msg" :class="m.role">
            <div class="msg-avatar">
              <el-icon v-if="m.role === 'assistant'"><MagicStick /></el-icon>
              <el-icon v-else><User /></el-icon>
            </div>
            <div class="msg-content">
              {{ m.content }}
            </div>
          </div>
          <div v-if="loading" class="msg assistant">
            <div class="msg-avatar"><el-icon><MagicStick /></el-icon></div>
            <div class="msg-content">
              <el-icon class="is-loading"><Loading /></el-icon>
            </div>
          </div>
        </div>

        <div class="suggest-row" v-if="messages.length <= 1">
          <span class="sg-label">试试：</span>
          <el-tag
            v-for="s in suggestions"
            :key="s"
            size="small"
            effect="plain"
            class="sg-tag"
            @click="ask(s)"
          >
            {{ s }}
          </el-tag>
        </div>

        <div class="chat-input">
          <el-input
            v-model="input"
            placeholder="问点关于天空的问题…"
            @keyup.enter="send"
          >
            <template #append>
              <el-button type="primary" :loading="loading" @click="send">
                <el-icon><Promotion /></el-icon>
              </el-button>
            </template>
          </el-input>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted } from 'vue'
import { MagicStick, User, Loading, Promotion } from '@element-plus/icons-vue'
import { aiApi } from '@/api'

const forecast = ref([])
const messages = ref([
  {
    role: 'assistant',
    content:
      '你好，我是天空助手 ✨ 可以问我晚霞怎么形成、什么天气适合出片、相机参数怎么设置。你的每条记录都绑定了温度、湿度、云量分项、风速、能见度，我可以基于它们做趋势分析。'
  }
])
const suggestions = ref(['晚霞怎么形成的', '火烧云拍摄参数', '云量多少最好出片', '什么天气适合拍星空'])
const input = ref('')
const loading = ref(false)
const chatBody = ref()
// 当前回答引擎：由 BFF /api/ai/chat 的 engine 字段驱动，未提问时默认规则引擎
const chatEngine = ref('rule')
const chatFallback = ref(false)
const engineLabel = computed(() => (chatEngine.value === 'deepseek' ? 'DeepSeek' : '规则引擎'))

function scoreColor(s) {
  if (s >= 80) return '#16a34a'
  if (s >= 60) return '#3b82f6'
  if (s >= 40) return '#f59e0b'
  return '#9ca3af'
}

async function scroll() {
  await nextTick()
  if (chatBody.value) chatBody.value.scrollTop = chatBody.value.scrollHeight
}

async function ask(text) {
  if (loading.value) return
  messages.value.push({ role: 'user', content: text })
  await scroll()
  loading.value = true
  try {
    const res = await aiApi.chat(text)
    // request.js 已剥掉信封并补 data 自引用；Mock 模式仍返回 { content }
    const data = res?.data && typeof res.data === 'object' ? res.data : res
    messages.value.push({ role: 'assistant', content: data.answer || data.content || '暂时没有可用的回答。' })
    chatEngine.value = data.engine === 'deepseek' ? 'deepseek' : 'rule'
    chatFallback.value = data.fallback === true
    if (data.suggestions) suggestions.value = data.suggestions
  } catch (e) {
    messages.value.push({ role: 'assistant', content: '网络请求失败，请稍后再试。' })
  } finally {
    loading.value = false
    scroll()
  }
}

function send() {
  if (!input.value.trim()) return
  ask(input.value.trim())
  input.value = ''
}

onMounted(async () => {
  // 不传坐标时后端用默认城市；失败只留空预测卡片，不阻塞聊天区
  try {
    const res = await aiApi.getSunsetForecast()
    forecast.value = res.data
  } catch (e) {
    forecast.value = []
  }
  scroll()
})
</script>

<style scoped lang="scss">
.assistant-page {
  display: grid;
  grid-template-columns: 400px 1fr;
  gap: 16px;
  padding: 16px;
  height: calc(100vh - 60px);
}

.as-left {
  overflow-y: auto;
}

.forecast-card {
  background: #fff;
  border: 1px solid var(--sk-border);
  border-radius: var(--sk-radius);
  padding: 16px 18px;
}

.fc-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 14px;

  h3 {
    font-size: 15px;
    margin: 0 0 4px 0;
    font-weight: 600;
  }

  p {
    font-size: 12px;
    color: var(--sk-text-secondary);
    margin: 0;
  }
}

.fc-item {
  display: grid;
  grid-template-columns: 54px 46px 1fr 46px 56px;
  align-items: center;
  gap: 8px;
  padding: 10px 0;
  border-bottom: 1px dashed var(--sk-border);

  &.today {
    background: #f0fdf4;
    border-radius: 6px;
    padding-left: 8px;
    padding-right: 8px;
  }
}

.fci-date {
  b {
    display: block;
    font-size: 13px;
  }

  span {
    font-size: 11px;
    color: var(--sk-text-secondary);
  }
}

.fci-city {
  font-size: 12px;
  color: var(--sk-text-secondary);
}

.fci-track {
  height: 6px;
  background: #f0f2f5;
  border-radius: 3px;
  overflow: hidden;
}

.fci-fill {
  height: 100%;
  border-radius: 3px;
}

.fci-meta {
  font-size: 11px;
  color: var(--sk-text-secondary);
  margin-top: 5px;
  white-space: nowrap;
}

.fci-score {
  text-align: center;
  font-size: 17px;
  font-weight: 600;

  small {
    display: block;
    font-size: 10px;
    font-weight: 400;
  }
}

.fci-sunset {
  font-size: 11px;
  color: var(--sk-text-secondary);
  text-align: right;
}

.as-right {
  display: flex;
}

.chat-box {
  background: #fff;
  border: 1px solid var(--sk-border);
  border-radius: var(--sk-radius);
  display: flex;
  flex-direction: column;
  flex: 1;
  overflow: hidden;
}

.chat-head {
  height: 52px;
  border-bottom: 1px solid var(--sk-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 18px;
}

.fallback-tip {
  padding: 8px 18px;
  background: #fffbeb;
  border-bottom: 1px solid #fde68a;
  color: #92400e;
  font-size: 12px;
  line-height: 1.5;
}

.ch-title {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 15px;
  font-weight: 600;
  color: var(--sk-primary);
}

.chat-body {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}

.msg {
  display: flex;
  gap: 10px;
  margin-bottom: 18px;

  &.user {
    flex-direction: row-reverse;

    .msg-content {
      background: var(--sk-primary);
      color: #fff;
      border-radius: 12px 12px 2px 12px;
    }

    .msg-avatar {
      background: #dbeafe;
      color: #1d4ed8;
    }
  }
}

.msg-avatar {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: #dcfce7;
  color: #16a34a;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.msg-content {
  background: #f3f4f6;
  border-radius: 12px 12px 12px 2px;
  padding: 10px 14px;
  font-size: 13px;
  line-height: 1.75;
  max-width: 78%;
}

.suggest-row {
  padding: 10px 18px;
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  border-top: 1px dashed var(--sk-border);

  .sg-label {
    font-size: 12px;
    color: var(--sk-text-secondary);
  }

  .sg-tag {
    cursor: pointer;
  }
}

.chat-input {
  padding: 14px 18px;
  border-top: 1px solid var(--sk-border);
}
</style>
