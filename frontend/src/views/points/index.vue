<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">我的拍摄点</h2>
        <p class="page-desc">
          共 {{ points.length }} 个拍摄点。当前为 Mock 模式展示经纬度分布；接入高德 Key 后将在真实地图上标注
        </p>
      </div>
      <el-button type="primary" :icon="Plus" @click="showAdd = true">新增拍摄点</el-button>
    </div>

    <div class="mock-map">
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="此处预留给高德地图 JS API。配置 VITE_AMAP_KEY 与 VITE_AMAP_SECURITY_CODE 后，将渲染真实地图并支持点击选点、逆地理编码"
        style="margin-bottom: 14px"
      />
      <div class="map-canvas">
        <svg viewBox="0 0 800 420" class="map-svg">
          <rect width="800" height="420" fill="#eaf2f7" />
          <path d="M0 90 L200 70 L360 110 L520 80 L800 130 L800 0 L0 0 Z" fill="#d6e6f0" />
          <path d="M0 420 L200 380 L400 400 L620 360 L800 390 L800 420 Z" fill="#d6e6f0" />
          <g stroke="#c8dbe6" stroke-width="1">
            <line v-for="i in 9" :key="'h' + i" :x1="0" :y1="i * 46" x2="800" :y2="i * 46" />
            <line v-for="i in 16" :key="'v' + i" :x1="i * 50" y1="0" :x2="i * 50" y2="420" />
          </g>
          <g v-for="(p, i) in points" :key="p.id">
            <circle
              :cx="project(p)[0]"
              :cy="project(p)[1]"
              :r="6 + Math.min(10, p.count * 0.6)"
              fill="#16a34a"
              fill-opacity="0.28"
              stroke="#16a34a"
              stroke-width="1.5"
            />
            <circle :cx="project(p)[0]" :cy="project(p)[1]" r="3.5" fill="#16a34a" />
            <text
              :x="project(p)[0] + 10"
              :y="project(p)[1] + 4"
              font-size="11"
              fill="#374151"
            >
              {{ p.cityName }}
            </text>
          </g>
        </svg>
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>拍摄点列表</span></div>
      <el-table class="mobile-table points-table" :data="points" style="width: 100%">
        <el-table-column label="名称" min-width="130">
          <template #default="{ row }">
            <b>{{ row.name }}</b>
            <el-tag v-if="row.count >= 15" size="small" type="success" effect="plain" style="margin-left: 6px">常用</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="cityName" label="城市" width="90" />
        <el-table-column label="经纬度" min-width="190">
          <template #default="{ row }">
            <span class="text-muted" style="font-size: 12px">
              {{ row.latitude.toFixed(4) }}, {{ row.longitude.toFixed(4) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="coordSystem" label="坐标系" width="90" />
        <el-table-column prop="count" label="记录数" width="90" sortable />
        <el-table-column label="平均出片指数" width="130">
          <template #default="{ row }">
            <el-progress
              :percentage="row.avgScore"
              :stroke-width="8"
              :color="scoreColor(row.avgScore)"
              :format="() => row.avgScore"
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="160">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="viewRecords(row)">查看记录</el-button>
            <el-button link size="small" @click="showAdd = true">编辑</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="showAdd" title="新增拍摄点" width="480px">
      <el-form label-width="90px">
        <el-form-item label="名称">
          <el-input v-model="newPoint.name" placeholder="如：宿舍阳台 / 天台" />
        </el-form-item>
        <el-form-item label="城市">
          <el-input v-model="newPoint.cityName" placeholder="城市名" />
        </el-form-item>
        <el-form-item label="经度">
          <el-input-number v-model="newPoint.longitude" :precision="6" :step="0.01" :min="-180" :max="180" style="width: 100%" />
        </el-form-item>
        <el-form-item label="纬度">
          <el-input-number v-model="newPoint.latitude" :precision="6" :step="0.01" :min="-90" :max="90" style="width: 100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showAdd = false">取消</el-button>
        <el-button type="primary" @click="showAdd = false; ElMessage.success('已保存')">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { pointApi } from '@/api'

const router = useRouter()
const points = ref([])
const showAdd = ref(false)
const newPoint = ref({ name: '', cityName: '', latitude: 30.2741, longitude: 120.1551 })

// 简单等距投影到画布
function project(p) {
  const x = ((p.longitude - 73) / (136 - 73)) * 760 + 20
  const y = ((54 - p.latitude) / (54 - 3)) * 380 + 20
  return [x.toFixed(0), y.toFixed(0)]
}

function scoreColor(s) {
  if (s >= 80) return '#16a34a'
  if (s >= 60) return '#3b82f6'
  if (s >= 40) return '#f59e0b'
  return '#9ca3af'
}

function viewRecords(row) {
  router.push({ path: '/records', query: { city: row.cityName } })
}

onMounted(async () => {
  const res = await pointApi.getPoints()
  points.value = res.data
})
</script>

<style scoped lang="scss">
.mock-map {
  background: #fff;
  border: 1px solid var(--sk-border);
  border-radius: var(--sk-radius);
  padding: 16px 18px;
  margin-bottom: 16px;
}

.map-canvas {
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid var(--sk-border);
}

.map-svg {
  width: 100%;
  height: auto;
  display: block;
}

@media (max-width: 768px) {
  :deep(.points-table) {
    td:nth-child(1)::before { content: '名称'; }
    td:nth-child(2)::before { content: '城市'; }
    td:nth-child(3)::before { content: '经纬度'; }
    td:nth-child(4)::before { content: '坐标系'; }
    td:nth-child(5)::before { content: '记录数'; }
    td:nth-child(6)::before { content: '平均出片指数'; }
    td:nth-child(7)::before { content: '操作'; }
  }
}
</style>
