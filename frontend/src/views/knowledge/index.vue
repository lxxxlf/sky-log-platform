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
  1: '<h4>为什么要先分层</h4><p>天空的云不是一个平面，而是分布在不同高度的<b>三层介质</b>。晚霞能不能出片，取决于这三层各自扮演什么角色：低云负责遮挡，中云负责染色，高云负责铺色。把它们混为一谈，就很难理解为什么"多云"有时惊艳、有时灰蒙蒙。</p><h4>三层云怎么分</h4><p><b>低云</b>（云底 2000 米以下）：积云、层积云、层云、碎雨云，由水滴组成，遮挡力最强。<br/><b>中云</b>（2000—6000 米）：高积云、高层云，是晚霞最主要的染色对象。<br/><b>高云</b>（6000 米以上）：卷云、卷层云、卷积云，由冰晶组成，位置高、遮挡少，负责把霞光铺成大面积渐变幕布。</p><h4>出片的云层配方</h4><p>经验口诀是<b>低云要少、中云要多、高云随缘</b>。低云超过八成会把夕阳挡死；中云三到七成且透光性好，最容易被染成火烧云；高云有则增加层次，没有也能出片。本平台的晚霞指数把 cloudLow / cloudMid / cloudHigh 分别作为独立因子，正是基于这个逻辑。</p><h4>观察练习</h4><p>下次出门先抬头看低空是否压着厚云，再看中层有没有片状或块状的染色介质，最后看高空有没有丝缕或薄幕。三步看完，基本就能判断今晚值不值得等。</p>',
  2: '<h4>瑞利散射：同一个原理的两种表现</h4><p>阳光由不同波长的色光组成。空气分子对短波蓝光的散射远强于长波红光，所以<b>白天抬头是蓝色</b>——那其实是散射到各处的蓝光。日出日落时情况反过来：阳光要斜穿过更厚的大气，路径长度约为正午的 <b>38 倍</b>，蓝光在途中被散射殆尽，抵达眼睛的主要是红橙光。</p><h4>云为什么会被染色</h4><p>云本身是白色的，它反射的是照到它上面的光。当斜射的阳光只剩红橙成分，中高云就成了"幕布"，被染成金黄、橙红、品红。高度越高的云，接收的光走过的路径越长，颜色往往越偏红、越通透。</p><h4>颜色梯度的成因</h4><p>同一场晚霞里常出现从黄到橙、再到红紫的过渡：太阳附近光程最短偏黄，远处云层光程更长偏红，高空薄云因散射叠加偏紫。理解这个梯度，就能解释为什么"天被烧成两半"的画面只在某些角度出现。</p><h4>两个常见误区</h4><p>一是认为霾越重越红——适度气溶胶确实加深红色，但重霾会让云层发脏、能见度骤降；二是只看云不看空气透明度。本平台的晚霞指数把<b>能见度</b>与云结构分开计分，就是为了避免把污染误判成好霞。</p>',
  3: '<h4>参数速查</h4><p><b>光圈</b> f/8—f/11：保证从近景到天顶的锐度一致。<br/><b>ISO</b> 100—400：宁可延长快门也不要硬拉感光度。<br/><b>白平衡</b> 5000—6500K，或用"日落"预设；想保留原始氛围就拍 RAW 后期再定。<br/><b>快门</b> 由曝光决定，日落后上三脚架，慢到几秒也正常。</p><h4>曝光是最关键的一步</h4><p>天空是典型的高动态范围场景。对着亮处测光会过曝发白，对着暗处测光又会让霞光失去层次。稳妥做法是：<b>点测太阳附近最亮的云，曝光补偿 -1 到 -1.5 EV</b>，再开启 -2 / 0 / +2 的包围曝光后期合成。</p><h4>对焦与防眩光</h4><p>三脚架固定后手动对焦到无穷远，并稍微回退一格确认合焦；自动对焦在纯天空上经常拉风箱。朝太阳方向拍摄务必装遮光罩，或用手挡住让太阳刚好在取景框外——直射光进入镜头产生的光斑会毁掉整张片子。</p><h4>构图取舍</h4><p>三分法把地平线放在下三分线；想表现云的纵深感就用竖构图；70—200mm 长焦能把不同高度的多层云压缩在一起，比广角更容易拍出层次。</p>',
  4: '<h4>60 分钟的黄金窗口</h4><p>晚霞拍摄窗口是<b>日落前 40 分钟到日落后 20 分钟</b>。前 20—40 分钟太阳还在地平线上，云底开始被染色，色彩最饱和；日落瞬间云顶亮、云底暗，对比最强；日落后 0—20 分钟进入蓝调时刻，天空深蓝、地面灯亮，冷暖反差最好。</p><h4>不要只看"晴"或"阴"</h4><p>天气 App 的单一标签没有信息量。真正要看的是<b>云量与云型</b>：低云低于两成、中高云三到六成时出片概率最高；低云超过八成基本看不到霞光；万里无云虽然能拍，但天空会缺少层次。</p><h4>提前到场是基本功</h4><p>日落时间可在平台"晚霞预测"里按城市或经纬度查询。建议按日落时刻<b>提前 40 分钟</b>到位，先踩点找机位、试曝光，再等色彩出现。霞光最浓的阶段往往只有十几分钟，临时找角度一定来得及吗？通常来不及。</p><h4>指数怎么用</h4><p>平台的晚霞出片指数按云结构、降水、风速、能见度加权。排序看未来 7 天的高分日期，优先安排指数最高的那天出门；指数相近时再结合日落时间与自己的机位距离做取舍。</p>',
  5: '<h4>手机反而有优势</h4><p>现代手机的夜景模式会做多帧堆栈，在弱光下能保住天空的渐变，这一点甚至优于不少入门相机。主流旗舰还支持 RAW 或 ProRAW，后期空间足够大。所以"手机拍不好晚霞"是过时的判断。</p><h4>四个设置动作</h4><p>一，对准霞光最亮处点一下屏幕，长按出现<b>AE/AF 锁定</b>，防止构图时曝光乱跳；二，开启 HDR 或夜景模式，并稳住至少 3 秒；三，曝光补偿下调 0.3—0.7 档保住高光；四，切到 RAW 格式，后期把白平衡往暖里拉。</p><h4>两个容易忽略的技巧</h4><p><b>竖构图</b>：晚霞的层次是从地平线向天顶纵向展开的，竖拍更能表现纵深。<b>2—3 倍长焦</b>：把不同高度的多层云压缩成一片，比广角更有味道；但不要用数码变焦硬拉，画质损失明显。</p><h4>什么时候还是该用相机</h4><p>需要大尺寸输出、极端动态范围的包围曝光，或长时间延时摄影时，相机的传感器和手动控制仍有优势。日常记录、社交媒体分享，手机完全够用。</p>',
  6: '<h4>调色顺序不能乱</h4><p>正确的顺序是<b>曝光 → 白平衡 → 分区调整 → 局部饱和 → 收点</b>。顺序错了，后面每一步都在脏数据上操作，怎么调都发浑。</p><h4>第一步：把高光拉回来</h4><p>先压亮部，让云层纹理重新显现。如果原始文件已经过曝成一片白，后面的色温与饱和度调整都救不回来——这也是前期宁可欠曝一档的原因。</p><h4>第二步：白平衡与分区</h4><p>色温往暖方向拉 300—600K 即可，原本就偏红的片子再拉会变成廉价的"西红柿"。分区调整时：<b>高光偏橙或品红</b>，<b>中间调保持中性</b>，<b>阴影偏青蓝</b>，用冷暖对比制造空间感。</p><h4>第三步：只加局部饱和</h4><p>饱和度只加天空、不要全图加，否则绿色植被会变得很假。可以配合 HSL 单独微调橙色与品红的明度，让霞光更通透而不刺眼。</p><h4>最后收一点</h4><p>给最亮处加一个极小的高光晕能增加现场感，但半径和强度都要克制。调完把手机亮度调到最低再看一遍：很多在电脑上看很惊艳的片子，在小屏上会显得过火。</p>',
  7: '<h4>海边</h4><p>海平面低、视线开阔，日落光线穿过的大气路径最长，晚霞往往最红。缺点是风大，三脚架要压重，镜头前容易溅盐雾，收工后要擦干净。</p><h4>城市</h4><p>建筑遮挡地平线，需要提前用平台查日落方位角，在楼缝或高架桥下找"天空窗口"。城市拍摄的加分项是蓝调时刻的灯光——暖黄街灯配深蓝天空，冷暖对比是郊区拍不到的。</p><h4>山地与高原</h4><p>海拔每升高 300 米，大气厚度约减少 3%，霞光更纯净、饱和度更高。在高原看到的是"接近日落的云顶"，颜色层次与平原完全不同。缺点是天气变化快，要留足机动时间。</p><h4>怎么选点</h4><p>三个条件优先：<b>西向视野无遮挡</b>、<b>前景有层次</b>（水面、山脊、建筑剪影）、<b>交通与撤离方便</b>。平台"我的拍摄点"可以提前记录城市坐标和机位备注，配合晚霞预测直接看到每个点的出片指数。</p><h4>季节与纬度</h4><p>日落方位和时间随季节、纬度变化，同一机位夏天与冬天的太阳落点可能相差几十度。不要凭记忆判断，拍前查一次当天的方位角更稳。</p>',
  8: '<h4>结露：最容易被忽视的杀手</h4><p>从冷环境进入暖环境时，水汽会在镜头和机身上凝结。正确做法是把相机<b>提前装进密封袋</b>，让它在袋内缓慢回温至少 20 分钟再取出。不要在温差大时频繁进出室内。</p><h4>沙尘与湿度</h4><p>海边、高原风大，换镜头是最容易进沙的时刻：先转下镜头，机身朝下再换。备一支气吹，比任何刷子都管用。潮湿地区放干燥剂，长期不用的相机要定期开机通电。</p><h4>低温下的电池</h4><p>锂电池在低温下容量骤降，冬天拍延时尤其明显。备用电池放在贴身口袋保温，轮换使用；回到室内后不要立刻充电，等电池回到室温。</p><h4>清洁顺序</h4><p>先气吹吹掉浮尘，再用镜头布轻擦，最后才用清洁液。普通纸巾和衣角会留下细微划痕，一次可能看不出来，累积几年就很明显。</p><h4>防潮箱不是可选项</h4><p>从海边、雨季或瀑布这类水汽重的机位回来，镜头要<b>立刻</b>进防潮箱并放干燥剂。温差导致的冷凝水会在镜头内壁形成霉斑，一旦长霉很难彻底清除，维修成本远高于一台干燥箱。</p>'
}

/**
 * 8 篇文章配图：全部复用 public/demo 中已有的 Unsplash 真实照片，按主题匹配。
 * 封面与正文共用同一张图；渐变仍作为加载占位，图片加载失败时由 onerror 回退。
 */
const ARTICLE_PHOTOS = {
  1: { file: 'sky-01.webp', alt: '层叠云团与缝隙光，展示云层垂直结构', caption: '分层观察：低云遮挡、中云染色、高云铺幕，共同决定晚霞的层次。' },
  2: { file: 'sky-02.webp', alt: '被夕阳染成橙红与深蓝的积云', caption: '染色原理：阳光斜穿大气，蓝光被散射殆尽，红色长波照亮云体。' },
  3: { file: 'sky-05.webp', alt: '夕阳下的草地与树木剪影', caption: '曝光基准：对准高光压一档，云层纹理与地面剪影才能同时保留。' },
  4: { file: 'sky-04.webp', alt: '山脊尽头的落日星芒', caption: '窗口期：太阳贴近地平线的十几分钟，光线角度最低、色彩最浓。' },
  5: { file: 'sky-24.webp', alt: '暮色中的山峰与河谷', caption: '手机也能拍：开启 HDR、锁定曝光，暮色渐变同样能留住层次。' },
  6: { file: 'sky-10.webp', alt: '薄雾中的层叠山峦', caption: '调色参照：冷暖对比与层次过渡，是晚霞后期的核心目标。' },
  7: { file: 'sky-20.webp', alt: '海边暮色与贴近海面的薄云', caption: '地点选择：海边视线开阔，是观察低角度霞光的经典机位。' },
  8: { file: 'sky-17.webp', alt: '瀑布周围水汽充沛的森林环境', caption: '潮湿环境：水汽重的机位，收工后立刻防潮是器材保养第一步。' }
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
