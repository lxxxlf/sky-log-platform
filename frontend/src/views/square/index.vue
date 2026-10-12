<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">天空广场</h2>
        <p class="page-desc">浏览其他人的天空记录，点赞收藏你喜欢的画面</p>
      </div>
      <el-radio-group v-model="sort" @change="load">
        <el-radio-button value="latest">最新</el-radio-button>
        <el-radio-button value="hot">最热</el-radio-button>
        <el-radio-button value="score">出片指数</el-radio-button>
      </el-radio-group>
    </div>

    <div v-if="featured.length" class="featured">
      <div class="f-title">
        <el-icon><StarFilled /></el-icon> 本周精选
      </div>
      <div class="f-strip">
        <el-image
          v-for="r in featured"
          :key="r.id"
          :src="r.imageUrl"
          fit="cover"
          class="f-img"
          @click="$router.push(`/records/${r.id}`)"
        >
          <template #placeholder><div class="f-ph" /></template>
        </el-image>
      </div>
    </div>

    <div v-loading="loading" class="square-grid">
      <div v-for="r in list" :key="r.id" class="sq-card" @click="$router.push(`/records/${r.id}`)">
        <el-image :src="r.imageUrl" fit="cover" class="sq-img" lazy />
        <div class="sq-overlay">
          <div class="sq-score" :style="{ background: 'rgba(0,0,0,0.5)' }">{{ r.sunsetScore }}</div>
        </div>
        <div class="sq-body">
          <div class="sq-title">{{ r.title }}</div>
          <div class="sq-meta">
            <el-avatar :size="18" class="sq-avatar">{{ r.cityName.charAt(0) }}</el-avatar>
            <span>{{ r.cityName }}</span>
            <span class="dot">·</span>
            <span>{{ r.shootTime.slice(5, 10) }}</span>
          </div>
        </div>
        <div class="sq-foot" @click.stop>
          <span class="sq-stat"><el-icon><View /></el-icon> {{ r.viewCount }}</span>
          <span class="sq-stat like" @click="like(r)">
            <el-icon><Star /></el-icon> {{ r.likeCount }}
          </span>
        </div>
      </div>
    </div>

    <div v-if="total > 0" class="pager">
      <el-pagination
        v-model:current-page="page"
        :page-size="12"
        :total="total"
        layout="prev, pager, next"
        @current-change="load"
      />
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { StarFilled, View, Star } from '@element-plus/icons-vue'
import { squareApi, recordApi } from '@/api'

const sort = ref('latest')
const list = ref([])
const featured = ref([])
const total = ref(0)
const page = ref(1)
const loading = ref(false)

async function load() {
  loading.value = true
  try {
    const res = await squareApi.getSquare({ sort: sort.value, page: page.value, size: 12 })
    list.value = res.data.list
    total.value = res.data.total
  } finally {
    loading.value = false
  }
}

async function like(r) {
  const res = await recordApi.toggleLike(r.id)
  r.likeCount = res.data.likeCount
  ElMessage.success(res.data.liked ? '已点赞' : '已取消')
}

onMounted(async () => {
  const f = await squareApi.getFeatured()
  featured.value = f.data
  load()
})
</script>

<style scoped lang="scss">
.featured {
  background: #fff;
  border: 1px solid var(--sk-border);
  border-radius: var(--sk-radius);
  padding: 14px 18px;
  margin-bottom: 16px;
}

.f-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
  color: #f59e0b;
}

.f-strip {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px;
}

.f-img {
  width: 100%;
  height: 130px;
  border-radius: 6px;
  cursor: pointer;
  transition: transform 0.15s;

  &:hover {
    transform: scale(1.03);
  }
}

.f-ph {
  width: 100%;
  height: 100%;
  background: #f0f2f5;
}

.square-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(232px, 1fr));
  gap: 16px;
  min-height: 200px;
}

.sq-card {
  background: #fff;
  border: 1px solid var(--sk-border);
  border-radius: var(--sk-radius);
  overflow: hidden;
  cursor: pointer;
  transition: box-shadow 0.18s, transform 0.18s;

  &:hover {
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.09);
    transform: translateY(-2px);
  }
}

.sq-img {
  width: 100%;
  height: 168px;
  display: block;
}

.sq-overlay {
  position: absolute;
}

.sq-score {
  position: absolute;
  right: 8px;
  top: 8px;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 10px;
}

.sq-body {
  padding: 10px 12px 8px;
}

.sq-title {
  font-size: 13px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 6px;
}

.sq-meta {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--sk-text-secondary);

  .sq-avatar {
    background: #dcfce7;
    color: #16a34a;
    font-size: 10px;
  }

  .dot {
    opacity: 0.5;
  }
}

.sq-foot {
  border-top: 1px solid var(--sk-border);
  padding: 7px 12px;
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: var(--sk-text-secondary);
}

.sq-stat {
  display: flex;
  align-items: center;
  gap: 4px;

  &.like {
    cursor: pointer;

    &:hover {
      color: #f59e0b;
    }
  }
}

.pager {
  margin-top: 18px;
  display: flex;
  justify-content: center;
}
</style>
