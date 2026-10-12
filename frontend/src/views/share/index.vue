<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">分享中心</h2>
        <p class="page-desc">选择一张天空记录，自动生成带气象数据的精美卡片</p>
      </div>
    </div>

    <el-row :gutter="16">
      <el-col :xs="24" :md="10">
        <div class="panel-card">
          <div class="panel-title"><span>选择记录</span></div>
          <div class="rec-list">
            <div
              v-for="r in list.slice(0, 12)"
              :key="r.id"
              class="rec-item"
              :class="{ active: current?.id === r.id }"
              @click="select(r)"
            >
              <el-image :src="r.imageUrl" fit="cover" class="ri-img" />
              <div class="ri-info">
                <div class="ri-title">{{ r.title }}</div>
                <div class="ri-meta">{{ r.cityName }} · {{ r.shootTime.slice(0, 10) }}</div>
              </div>
              <div class="ri-score">{{ r.sunsetScore }}</div>
            </div>
          </div>
        </div>
      </el-col>

      <el-col :xs="24" :md="14">
        <div class="panel-card">
          <div class="panel-title">
            <span>卡片预览</span>
            <el-radio-group v-model="template" size="small">
              <el-radio-button value="simple">简约</el-radio-button>
              <el-radio-button value="cinema">电影感</el-radio-button>
              <el-radio-button value="calendar">日历风</el-radio-button>
            </el-radio-group>
          </div>

          <div class="preview-box">
            <canvas ref="canvasRef" width="400" height="640" class="card-canvas" />
          </div>

          <div class="actions">
            <el-button type="primary" :icon="Download" @click="download">下载 PNG</el-button>
            <el-button :icon="CopyDocument" @click="copyLink">复制链接</el-button>
          </div>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Download, CopyDocument } from '@element-plus/icons-vue'
import { recordApi } from '@/api'

const list = ref([])
const current = ref(null)
const template = ref('simple')
const canvasRef = ref()

const THEMES = {
  simple: { bg: '#0f172a', accent: '#22c55e', text: '#f8fafc', sub: '#94a3b8' },
  cinema: { bg: '#1a0f0a', accent: '#f59e0b', text: '#fffbeb', sub: '#d6d3d1' },
  calendar: { bg: '#f8fafc', accent: '#16a34a', text: '#0f172a', sub: '#64748b' }
}

async function load() {
  const res = await recordApi.getRecords({ page: 1, size: 12 })
  list.value = res.data.list
  if (res.data.list.length) select(res.data.list[0])
}

function select(r) {
  current.value = r
  render()
}

async function render() {
  if (!current.value || !canvasRef.value) return
  const rec = current.value
  const theme = THEMES[template.value]
  const canvas = canvasRef.value
  const ctx = canvas.getContext('2d')
  const W = canvas.width
  const H = canvas.height

  // 背景
  ctx.fillStyle = theme.bg
  ctx.fillRect(0, 0, W, H)

  // 图片区（占上方 62%）
  const img = new Image()
  await new Promise((resolve) => {
    img.onload = resolve
    img.onerror = resolve
    img.src = rec.imageUrl
  })
  const imgH = H * 0.62
  try {
    ctx.drawImage(img, 0, 0, W, imgH)
  } catch {
    ctx.fillStyle = '#334155'
    ctx.fillRect(0, 0, W, imgH)
  }

  // 底部渐变遮罩，保证文字可读
  const grad = ctx.createLinearGradient(0, imgH - 100, 0, imgH + 60)
  grad.addColorStop(0, 'rgba(0,0,0,0)')
  grad.addColorStop(1, theme.bg)
  ctx.fillStyle = grad
  ctx.fillRect(0, imgH - 100, W, 160)

  // 标题
  ctx.fillStyle = theme.text
  ctx.font = '600 22px "PingFang SC", sans-serif'
  ctx.textAlign = 'left'
  wrapText(ctx, rec.title, 28, imgH + 34, W - 56, 28)

  // 副信息
  ctx.fillStyle = theme.sub
  ctx.font = '13px "PingFang SC", sans-serif'
  ctx.fillText(`${rec.cityName} · ${rec.shootTime.slice(0, 16)} · ${rec.weatherDesc}`, 28, imgH + 82)

  // 气象数据条
  const items = [
    ['云量', rec.cloudCover + '%'],
    ['气温', rec.temperature + '℃'],
    ['湿度', rec.humidity + '%'],
    ['风速', rec.windSpeed + 'km/h']
  ]
  const boxY = imgH + 104
  const boxW = (W - 56 - 24) / 4
  items.forEach((it, i) => {
    const x = 28 + i * (boxW + 8)
    ctx.fillStyle = theme.sub
    ctx.font = '11px "PingFang SC", sans-serif'
    ctx.fillText(it[0], x, boxY)
    ctx.fillStyle = theme.text
    ctx.font = '600 15px "PingFang SC", sans-serif'
    ctx.fillText(it[1], x, boxY + 20)
  })

  // 晚霞指数徽章
  ctx.fillStyle = theme.accent
  ctx.beginPath()
  ctx.roundRect(28, boxY + 38, 128, 34, 17)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.font = '600 13px "PingFang SC", sans-serif'
  ctx.fillText(`晚霞指数 ${rec.sunsetScore}`, 44, boxY + 60)

  // 品牌
  ctx.fillStyle = theme.sub
  ctx.font = '12px "PingFang SC", sans-serif'
  ctx.textAlign = 'right'
  ctx.fillText('天空状态记录平台', W - 28, H - 22)
  ctx.textAlign = 'left'
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const chars = [...text]
  let line = ''
  let yy = y
  chars.forEach((c) => {
    if (ctx.measureText(line + c).width > maxWidth) {
      ctx.fillText(line, x, yy)
      line = c
      yy += lineHeight
    } else {
      line += c
    }
  })
  ctx.fillText(line, x, yy)
}

function download() {
  const a = document.createElement('a')
  a.download = `天空卡片-${current.value?.title || 'sky'}-${Date.now()}.png`
  a.href = canvasRef.value.toDataURL('image/png')
  a.click()
  ElMessage.success('卡片已下载')
}

function copyLink() {
  const url = `${location.origin}/#/records/${current.value?.id}`
  navigator.clipboard?.writeText(url)
  ElMessage.success('链接已复制')
}

watch(template, render)

onMounted(load)
</script>

<style scoped lang="scss">
.rec-list {
  max-height: 560px;
  overflow-y: auto;
}

.rec-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  border-radius: 6px;
  cursor: pointer;
  margin-bottom: 4px;
  border: 1px solid transparent;

  &:hover {
    background: #f7faf8;
  }

  &.active {
    background: #f0fdf4;
    border-color: var(--sk-primary);
  }
}

.ri-img {
  width: 56px;
  height: 40px;
  border-radius: 5px;
  flex-shrink: 0;
}

.ri-info {
  flex: 1;
  min-width: 0;
}

.ri-title {
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ri-meta {
  font-size: 11px;
  color: var(--sk-text-secondary);
  margin-top: 2px;
}

.ri-score {
  font-size: 15px;
  font-weight: 600;
  color: var(--sk-primary);
}

.preview-box {
  display: flex;
  justify-content: center;
  background: #f1f3f5;
  border-radius: 8px;
  padding: 20px;
}

.card-canvas {
  width: 100%;
  max-width: 340px;
  height: auto;
  border-radius: 10px;
  box-shadow: 0 6px 22px rgba(0, 0, 0, 0.14);
  display: block;
}

.actions {
  display: flex;
  gap: 12px;
  margin-top: 16px;
  justify-content: center;
}
</style>
