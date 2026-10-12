<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">最佳拍摄日排行</h2>
        <p class="page-desc">按规则引擎计算的晚霞出片指数排序，附气象条件明细</p>
      </div>
      <el-select v-model="limit" style="width: 130px" @change="load">
        <el-option :value="10" label="Top 10" />
        <el-option :value="20" label="Top 20" />
        <el-option :value="50" label="Top 50" />
      </el-select>
    </div>

    <div v-loading="loading">
      <div
        v-for="(r, i) in list"
        :key="r.id"
        class="best-row"
        @click="$router.push(`/records/${r.id}`)"
      >
        <div class="br-rank" :class="'r' + (i + 1)">{{ String(i + 1).padStart(2, '0') }}</div>
        <el-image :src="r.imageUrl" fit="cover" class="br-img" />
        <div class="br-info">
          <div class="br-title">{{ r.title }}</div>
          <div class="br-meta">
            {{ r.cityName }} · {{ r.shootTime.slice(0, 16) }} ·
            <el-tag size="small" effect="plain" type="info">{{ r.weatherDesc }}</el-tag>
          </div>
          <div class="br-conds">
            <span>云量 <b>{{ r.cloudCover }}%</b></span>
            <span>气温 <b>{{ r.temperature }}℃</b></span>
            <span>风速 <b>{{ r.windSpeed }}km/h</b></span>
            <span>能见度 <b>{{ (r.visibility / 1000).toFixed(0) }}km</b></span>
          </div>
        </div>
        <div class="br-score">
          <div class="bs-num" :style="{ color: scoreColor(r.sunsetScore) }">{{ r.sunsetScore }}</div>
          <div class="bs-label">出片指数</div>
        </div>
      </div>
    </div>

    <el-empty v-if="!loading && !list.length" description="暂无数据" />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { analysisApi } from '@/api'

const loading = ref(false)
const list = ref([])
const limit = ref(10)

function scoreColor(s) {
  if (s >= 90) return '#15803d'
  if (s >= 80) return '#16a34a'
  if (s >= 60) return '#3b82f6'
  if (s >= 40) return '#f59e0b'
  return '#9ca3af'
}

async function load() {
  loading.value = true
  try {
    const res = await analysisApi.getBestDays(limit.value)
    list.value = res.data
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.best-row {
  background: #fff;
  border: 1px solid var(--sk-border);
  border-radius: var(--sk-radius);
  padding: 12px 16px;
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 10px;
  cursor: pointer;
  transition: box-shadow 0.15s, transform 0.15s;

  &:hover {
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.06);
    transform: translateX(2px);
  }
}

.br-rank {
  width: 34px;
  font-size: 17px;
  font-weight: 700;
  color: #cbd5e1;
  text-align: center;
  flex-shrink: 0;

  &.r1 {
    color: #f59e0b;
  }
  &.r2 {
    color: #94a3b8;
  }
  &.r3 {
    color: #b45309;
  }
}

.br-img {
  width: 108px;
  height: 72px;
  border-radius: 6px;
  flex-shrink: 0;
}

.br-info {
  flex: 1;
  min-width: 0;
}

.br-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 4px;
}

.br-meta {
  font-size: 12px;
  color: var(--sk-text-secondary);
  display: flex;
  align-items: center;
  gap: 5px;
  margin-bottom: 6px;
}

.br-conds {
  display: flex;
  gap: 14px;
  font-size: 12px;
  color: var(--sk-text-secondary);
  flex-wrap: wrap;

  b {
    color: var(--sk-text);
    font-weight: 500;
  }
}

.br-score {
  text-align: center;
  flex-shrink: 0;
  width: 76px;
}

.bs-num {
  font-size: 28px;
  font-weight: 700;
  line-height: 1.1;
}

.bs-label {
  font-size: 11px;
  color: var(--sk-text-secondary);
}
</style>
