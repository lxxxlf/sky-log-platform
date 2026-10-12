<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">时间轴相册</h2>
        <p class="page-desc">按年月时间线浏览全部天空记录，共 {{ totalMonths }} 个月份</p>
      </div>
    </div>

    <div v-loading="loading" class="timeline">
      <div v-for="g in groups" :key="g.month" class="month-block" :class="{ open: openMonths.includes(g.month) }">
        <div class="month-head" @click="toggle(g.month)">
          <div class="mh-left">
            <el-icon class="mh-arrow"><ArrowRight /></el-icon>
            <span class="mh-label">{{ g.monthLabel }}</span>
            <el-tag size="small" effect="plain" type="info">{{ g.count }} 张</el-tag>
          </div>
          <div class="mh-right">
            <span class="mh-hint">平均出片指数 {{ g.avgScore }}</span>
            <div class="mh-bar">
              <div class="mh-bar-inner" :style="{ width: g.avgScore + '%', background: scoreColor(g.avgScore) }" />
            </div>
          </div>
        </div>

        <el-collapse-transition>
          <div v-show="openMonths.includes(g.month)" class="month-body">
            <el-image
              v-for="r in g.items"
              :key="r.id"
              :src="r.imageUrl"
              fit="cover"
              class="thumb"
              @click="$router.push(`/records/${r.id}`)"
            >
              <template #placeholder><div class="thumb-ph" /></template>
            </el-image>
          </div>
        </el-collapse-transition>
      </div>
    </div>

    <el-empty v-if="!loading && !groups.length" description="还没有记录" />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ArrowRight } from '@element-plus/icons-vue'
import { recordApi } from '@/api'

const loading = ref(false)
const groups = ref([])
const openMonths = ref([])

function scoreColor(s) {
  if (s >= 80) return '#16a34a'
  if (s >= 60) return '#3b82f6'
  if (s >= 40) return '#f59e0b'
  return '#9ca3af'
}

function toggle(m) {
  const i = openMonths.value.indexOf(m)
  if (i > -1) openMonths.value.splice(i, 1)
  else openMonths.value.push(m)
}

const totalMonths = () => groups.value.length

onMounted(async () => {
  loading.value = true
  try {
    const res = await recordApi.getTimeline()
    groups.value = res.data
    openMonths.value = res.data.slice(0, 3).map((g) => g.month)
  } finally {
    loading.value = false
  }
})
</script>

<style scoped lang="scss">
.timeline {
  max-width: 1100px;
}

.month-block {
  background: #fff;
  border: 1px solid var(--sk-border);
  border-radius: var(--sk-radius);
  margin-bottom: 12px;
  overflow: hidden;
}

.month-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  cursor: pointer;
  user-select: none;

  &:hover {
    background: #f7faf8;
  }
}

.mh-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.mh-arrow {
  transition: transform 0.2s;
}

.open .mh-arrow {
  transform: rotate(90deg);
}

.mh-label {
  font-size: 15px;
  font-weight: 500;
}

.mh-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.mh-hint {
  font-size: 12px;
  color: var(--sk-text-secondary);
}

.mh-bar {
  width: 110px;
  height: 6px;
  background: #f0f2f5;
  border-radius: 3px;
  overflow: hidden;
}

.mh-bar-inner {
  height: 100%;
  border-radius: 3px;
  transition: width 0.3s;
}

.month-body {
  padding: 4px 18px 18px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 10px;
}

.thumb {
  width: 100%;
  height: 104px;
  border-radius: 6px;
  cursor: pointer;
  transition: transform 0.15s;

  &:hover {
    transform: scale(1.03);
  }
}

.thumb-ph {
  width: 100%;
  height: 100%;
  background: #f0f2f5;
}
</style>
