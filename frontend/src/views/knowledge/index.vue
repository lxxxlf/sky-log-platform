<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">天空知识库</h2>
        <p class="page-desc">云状图鉴、拍摄参数、光线时机与术语表</p>
      </div>
    </div>

    <div class="kb-layout">
      <div class="kb-side">
        <div class="side-title">分类</div>
        <div
          v-for="c in categories"
          :key="c"
          class="side-item"
          :class="{ active: activeCat === c }"
          @click="activeCat = c"
        >
          {{ c }}
          <span class="count">{{ countOf(c) }}</span>
        </div>
      </div>

      <div class="kb-main">
        <!-- T13：卡片骨架保持知识库网格密度 -->
        <div v-if="loading" class="kb-grid">
          <div v-for="n in 8" :key="`sk-${n}`" class="kb-card skeleton-card">
            <el-skeleton animated>
              <template #template>
                <el-skeleton-item variant="image" style="width: 100%; height: 132px" />
                <div style="padding: 12px 14px">
                  <el-skeleton-item variant="h3" style="width: 70%" />
                  <el-skeleton-item variant="text" style="width: 92%; margin-top: 10px" />
                  <el-skeleton-item variant="text" style="width: 55%; margin-top: 6px" />
                </div>
              </template>
            </el-skeleton>
          </div>
        </div>

        <el-empty
          v-else-if="!filtered.length"
          :description="activeCat === '全部' ? '还没有知识文章' : '该分类下暂无文章'"
        >
          <template #default>
            <el-button v-if="activeCat !== '全部'" type="primary" @click="activeCat = '全部'">查看全部分类</el-button>
            <el-button v-else type="primary" @click="router.push('/records')">去相册看看</el-button>
          </template>
        </el-empty>

        <div v-else class="kb-grid">
          <div v-for="a in filtered" :key="a.id" class="kb-card" @click="open(a)">
            <div class="kb-cover" :style="coverStyle(a.cover)">
              <img
                v-if="photoOf(a.id)"
                class="kb-cover-img"
                :src="photoOf(a.id).src"
                :alt="photoOf(a.id).alt"
                @error="hideBroken"
              />
              <span class="cover-cat">{{ a.category }}</span>
            </div>
            <div class="kb-body">
              <div class="kb-title">{{ a.title }}</div>
              <div class="kb-summary">{{ a.summary }}</div>
              <div class="kb-foot">
                <span><el-icon><View /></el-icon> {{ a.views }}</span>
                <el-button link type="primary" size="small" @click.stop="open(a)">阅读</el-button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <el-dialog v-model="detailVisible" :title="current?.title" width="680px">
      <div class="art-cat">{{ current?.category }}</div>
      <template v-if="photoOf(current?.id)">
        <div class="art-photo-wrap" :style="coverStyle(current?.cover)">
          <img
            class="art-photo"
            :src="photoOf(current?.id).src"
            :alt="photoOf(current?.id).alt"
            @error="hideBroken"
          />
        </div>
        <p class="art-caption">{{ photoOf(current?.id).caption }}</p>
      </template>
      <div class="art-body" v-html="current?.content" />
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { View } from '@element-plus/icons-vue'
import { knowledgeApi } from '@/api'
import { skyImage } from '@/utils/skyImage'

const router = useRouter()
const loading = ref(false)
const list = ref([])
const activeCat = ref('全部')
const detailVisible = ref(false)
const current = ref(null)

const categories = computed(() => ['全部', ...new Set(list.value.map((a) => a.category))])
const filtered = computed(() =>
  activeCat.value === '全部' ? list.value : list.value.filter((a) => a.category === activeCat.value)
)

const CONTENTS = {
  1: '<h4>什么是卷云</h4><p>卷云位于大气 <b>6—12 公里</b>高空，由冰晶组成，形态如羽毛、丝缕或钩卷。它们不会带来降水，常出现在天气系统到来之前，是「晴天转阴」的先行信号。</p><h4>拍摄要点</h4><p>卷云本身很淡，需要以深蓝天空为背景才能显形。建议 f/8、ISO 100、快门 1/200s 起步，日落前后 30 分钟光线斜射时层次最好。</p>',
  2: '<h4>积云的形态特征</h4><p>积云是 <b>低层</b>的块状云，高度约 0.5—2 公里，由水滴构成。晴天午后地表受热上升，积云会垂直发展成「花椰菜」状，日落前逐渐消散。</p><h4>为什么重要</h4><p>积云是晴天的标志，也是晚霞的前奏。当积云顶部开始被染成橙红色，说明太阳已经很低，是拍摄火烧云的信号。</p>',
  3: '<h4>层积云的特点</h4><p>层积云呈灰白色片状或块状，常成群铺满天空，多出现在锋面或冷空气过境时，通常伴随阴天或小雨。</p><h4>拍摄价值</h4><p>层积云虽然「不出片」，但它的层次与缝隙光在阴天拍摄中非常出彩，适合拍摄低调氛围的城市天空。</p>',
  4: '<h4>推荐参数</h4><p><b>光圈</b>：f/8 — f/11，保留云层细节<br/><b>快门</b>：1/60s（若有风或云移动快可降至 1/30s）<br/><b>ISO</b>：100 — 400，尽量压低以保留高光<br/><b>焦段</b>：24mm 广角拍全景，70-200mm 压缩云层层次</p><h4>关键设置</h4><p>三脚架固定后<b>手动对焦到无穷远</b>，曝光补偿 -0.3EV 至 -0.7EV 保住高光。逆光拍摄时开启包围曝光。</p>',
  5: '<h4>什么是蓝调时刻</h4><p>日落后约 <b>15—40 分钟</b>，太阳在地平线以下，天空呈现深邃的蓝色，地面灯火渐起。这段时间天空与地面亮度接近，是拍摄城市天际线和天空剪影的黄金窗口。</p><h4>建议参数</h4><p>f/5.6—f/8、快门 8—15s、ISO 400—800，配合三脚架。曝光要保住天空高光，让地面稍微欠曝一些。</p>',
  6: '<h4>魔幻时刻定义</h4><p>日落前 20 分钟到日落后 20 分钟，云层被低角度阳光染成橙红、金黄、紫红，这一窗口每天只有 <b>40 分钟左右</b>。</p><h4>为什么珍贵</h4><p>因为太阳高度角很低，阳光穿过的空气路径最长，短波蓝光被散射殆尽，剩下的红橙光才照亮云底。提前 40 分钟到场是基本功。</p>',
  7: '<h4>成数与云量</h4><p>天气预报中的云量用「成」表示：<b>1—2 成</b>为晴，<b>3—7 成</b>为多云，<b>8—10 成</b>为阴。一成约等于天空中 1/10 被云覆盖。</p><h4>晚霞最佳组合</h4><p>中高层云 4—7 成、低云 0—3 成。这个组合既能提供丰富的染色介质，又不会把夕阳完全遮住。</p>',
  8: '<h4>防潮要点</h4><p>从海边、高原或雨季带回的镜头，<b>立刻</b>放入防潮箱并放入干燥剂。温差导致的冷凝水会在镜头内壁形成霉斑，一旦出现很难彻底清除。</p><h4>清洁流程</h4><p>先气吹再镜头布，最后才用清洁液。避免用普通纸巾擦拭，会产生细微划痕。</p>'
}

/**
 * 8 篇文章配图：全部复用 public/demo 中已有的 Unsplash 真实照片，按主题匹配。
 * 封面与正文共用同一张图；渐变仍作为加载占位，图片加载失败时由 onerror 回退。
 */
const ARTICLE_PHOTOS = {
  1: { file: 'sky-20.webp', alt: '丝缕状卷云铺满暮色天空', caption: '丝缕状卷云：高空冰晶被风拉出的纤维纹理。' },
  2: { file: 'sky-11.webp', alt: '块状积云与傍晚天空', caption: '块状积云：热对流堆出的「花椰菜」状云顶。' },
  3: { file: 'sky-01.webp', alt: '灰白色层积云压低天空', caption: '层积云：成片铺开的灰白云层，常伴随阴天。' },
  4: { file: 'sky-05.webp', alt: '低角度夕阳与天空剪影', caption: '日落场景：压低曝光才能保住云层高光与层次。' },
  5: { file: 'sky-10.webp', alt: '日落后柔和的蓝调天空', caption: '蓝调时刻：日落后天空与地面亮度逐渐接近。' },
  6: { file: 'sky-02.webp', alt: '被夕阳染成橙红的云层', caption: '魔幻时刻：低角度阳光把中高云染成橙红。' },
  7: { file: 'sky-06.webp', alt: '疏密相间的云块', caption: '云量与云型：散开的云块是判断成数的直观参照。' },
  8: { file: 'sky-17.webp', alt: '瀑布旁潮湿的拍摄环境', caption: '潮湿环境：户外拍摄后器材防潮是基本功。' }
}

function photoOf(id) {
  const p = ARTICLE_PHOTOS[id]
  if (!p) return null
  return { ...p, src: `${import.meta.env.BASE_URL}demo/${p.file}` }
}

function hideBroken(event) {
  // 隐藏裂图，露出底层由 coverStyle() 生成的渐变占位
  event.target.style.display = 'none'
}

function countOf(c) {
  return list.value.filter((a) => a.category === c).length
}

function coverStyle(score) {
  return {
    backgroundImage: `url(${skyImage(score * 13 + 7, score, 400, 240)})`,
    backgroundSize: 'cover',
    backgroundPosition: 'center'
  }
}

function open(a) {
  current.value = { ...a, content: CONTENTS[a.id] || `<p>${a.summary}</p>` }
  detailVisible.value = true
}

onMounted(async () => {
  loading.value = true
  try {
    const res = await knowledgeApi.getKnowledge()
    list.value = res.data
  } finally {
    loading.value = false
  }
})
</script>

<style scoped lang="scss">
.kb-layout {
  display: grid;
  grid-template-columns: 190px 1fr;
  gap: 16px;
}

.kb-side {
  background: #fff;
  border: 1px solid var(--sk-border);
  border-radius: var(--sk-radius);
  padding: 14px 0;
  height: fit-content;
}

.side-title {
  font-size: 12px;
  color: var(--sk-text-secondary);
  padding: 0 18px 8px 0;
}

.side-item {
  padding: 10px 18px;
  font-size: 13px;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-left: 3px solid transparent;

  &:hover {
    background: #f7faf8;
  }

  &.active {
    background: #f0fdf4;
    color: var(--sk-primary);
    border-left-color: var(--sk-primary);
    font-weight: 500;
  }

  .count {
    font-size: 11px;
    color: var(--sk-text-secondary);
  }
}

.kb-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(268px, 1fr));
  gap: 16px;
  min-height: 200px;
}

.kb-card {
  background: #fff;
  border: 1px solid var(--sk-border);
  border-radius: var(--sk-radius);
  overflow: hidden;
  cursor: pointer;
  transition: box-shadow 0.18s, transform 0.18s;

  &:hover {
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08);
    transform: translateY(-2px);
  }

  &.skeleton-card {
    cursor: default;

    &:hover {
      box-shadow: none;
      transform: none;
    }
  }
}

.kb-cover {
  height: 132px;
  position: relative;

  .kb-cover-img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.cover-cat {
  position: absolute;
  left: 10px;
  bottom: 10px;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  font-size: 11px;
  padding: 3px 9px;
  border-radius: 10px;
  backdrop-filter: blur(3px);
}

.kb-body {
  padding: 12px 14px;
}

.kb-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 6px;
}

.kb-summary {
  font-size: 12px;
  color: var(--sk-text-secondary);
  line-height: 1.6;
  height: 38px;
  overflow: hidden;
}

.kb-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 8px;
  font-size: 12px;
  color: var(--sk-text-secondary);

  span {
    display: flex;
    align-items: center;
    gap: 4px;
  }
}

.art-cat {
  display: inline-block;
  background: #f0fdf4;
  color: #16a34a;
  font-size: 12px;
  padding: 3px 10px;
  border-radius: 10px;
  margin-bottom: 14px;
}

.art-photo-wrap {
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 10px;
  overflow: hidden;
  background-size: cover;
  background-position: center;

  .art-photo {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 10px;
  }
}

.art-caption {
  margin: 8px 0 16px;
  font-size: 12px;
  color: var(--sk-text-secondary);
}

.art-body {
  font-size: 14px;
  line-height: 1.9;
  color: #374151;

  :deep(h4) {
    font-size: 15px;
    margin: 20px 0 8px 0;
    color: #1f2937;
  }

  :deep(p) {
    margin: 0 0 12px 0;
  }
}

@media (max-width: 768px) {
  .kb-layout {
    grid-template-columns: 1fr;
  }

  .kb-side {
    display: flex;
    gap: 6px;
    padding: 8px;
    overflow-x: auto;
  }

  .side-title {
    display: none;
  }

  .side-item {
    flex: 0 0 auto;
    padding: 8px 12px;
    border-left: none;
    border-bottom: 3px solid transparent;
    white-space: nowrap;

    &.active {
      border-left-color: transparent;
      border-bottom-color: var(--sk-primary);
    }
  }

  .kb-grid {
    grid-template-columns: 1fr;
  }
}
</style>
