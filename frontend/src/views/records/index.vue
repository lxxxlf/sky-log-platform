<template>
  <div class="album-page page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">天空相册</h2>
        <p class="page-desc">上传照片后自动关联拍摄时刻的气象数据，共 {{ total }} 条记录</p>
      </div>
      <el-button type="primary" :icon="Plus" @click="openUpload">上传天空照片</el-button>
    </div>

    <!-- 筛选条 -->
    <div class="filter-bar">
      <el-select v-model="query.city" placeholder="全部城市" clearable style="width: 130px" @change="search">
        <el-option v-for="c in cities" :key="c" :label="c" :value="c" />
      </el-select>
      <el-select v-model="query.weatherDesc" placeholder="全部天气" clearable style="width: 120px" @change="search">
        <el-option v-for="w in ['晴', '多云', '阴', '雨']" :key="w" :label="w" :value="w" />
      </el-select>
      <div class="score-filter">
        <span class="label">晚霞指数</span>
        <el-slider
          v-model="scoreRange"
          range
          :min="0"
          :max="100"
          :step="5"
          :marks="{ 0: '0', 50: '50', 100: '100' }"
          :style="{ width: '220px' }"
          @change="search"
        />
      </div>
      <el-date-picker
        v-model="dateRange"
        type="daterange"
        range-separator="至"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        style="width: 240px"
        @change="search"
      />
      <el-input
        v-model="query.keyword"
        placeholder="搜索标题 / 描述 / 城市"
        clearable
        style="width: 220px"
        @keyup.enter="search"
        @clear="search"
      >
        <template #prefix><el-icon><Search /></el-icon></template>
      </el-input>
      <el-button :icon="Refresh" @click="reset">重置</el-button>
    </div>

    <!-- T13：卡片骨架与正式列表共用列数，避免加载时布局跳动 -->
    <div v-if="loading && !list.length" class="record-grid" :style="{ '--masonry-cols': columns }">
      <div v-for="n in columns * 2" :key="`sk-${n}`" class="record-card skeleton-card">
        <el-skeleton animated>
          <template #template>
            <el-skeleton-item variant="image" style="width: 100%; height: 150px" />
            <div style="padding: 12px 14px">
              <el-skeleton-item variant="h3" style="width: 70%" />
              <el-skeleton-item variant="text" style="width: 92%; margin-top: 10px" />
              <el-skeleton-item variant="text" style="width: 60%; margin-top: 6px" />
            </div>
          </template>
        </el-skeleton>
      </div>
    </div>

    <!-- 卡片流（T06：瀑布流 + 无限滚动 + LQIP） -->
    <div v-else class="record-grid" :style="{ '--masonry-cols': columns }">
      <div v-for="(r, i) in list" :key="r.id" class="record-card" @click="$router.push(`/records/${r.id}`)">
        <div class="card-img" @click.stop>
          <!-- T13：列表用 400px thumbUrl，灯箱预览用主图 imageUrl -->
          <el-image
            class="card-photo"
            :src="thumbUrlOf(r.imageUrl)"
            :alt="r.title"
            :preview-src-list="previewUrls"
            :initial-index="i"
            preview-teleported
            fit="cover"
            loading="lazy"
            :style="{ backgroundImage: `url(${lqip(r)})` }"
            @load="onImgLoad(r, $event)"
          />
          <div class="score-badge" :style="{ background: scoreBg(r.sunsetScore) }">{{ r.sunsetScore }}</div>
          <div v-if="r.featured" class="featured-tag">精选</div>
        </div>
        <div class="card-body">
          <div class="card-title">{{ r.title }}</div>
          <div class="card-meta">
            <span><el-icon><Clock /></el-icon> {{ r.shootTime.slice(0, 10) }}</span>
            <span><el-icon><Location /></el-icon> {{ r.cityName }}</span>
          </div>
          <div class="card-weather">
            <el-tag size="small" :type="weatherTagType(r.weatherDesc)" effect="light">{{ r.weatherDesc }}</el-tag>
            <span class="w-item">云量 {{ r.cloudCover }}%</span>
            <span class="w-item">{{ r.temperature }}℃</span>
            <span class="w-item">{{ r.humidity }}%RH</span>
          </div>
          <div class="card-tags">
            <el-tag v-for="t in r.tags.slice(0, 3)" :key="t" size="small" effect="plain" type="info">{{ t }}</el-tag>
          </div>
        </div>
        <div class="card-actions" @click.stop>
          <el-button link size="small" :icon="Star" @click="like(r)">
            {{ r.likeCount }}
          </el-button>
          <el-popconfirm title="确定删除这条记录？" @confirm="remove(r)">
            <template #reference>
              <el-button link size="small" :icon="Delete" />
            </template>
          </el-popconfirm>
        </div>
      </div>
    </div>

    <el-empty
      v-if="!loading && !list.length"
      :description="hasFilter ? '没有符合条件的天空记录，试试放宽筛选' : '还没有天空记录，上传第一张吧'"
    >
      <template #default>
        <el-button v-if="hasFilter" type="primary" @click="reset">重置筛选</el-button>
        <el-button v-else type="primary" @click="openUpload">上传第一张</el-button>
      </template>
    </el-empty>

    <!-- T06：触底哨兵 + 加载状态（替代页码分页，避免拉全量） -->
    <div ref="sentinel" class="scroll-sentinel">
      <span v-if="loadingMore" class="sentinel-text">加载中…</span>
      <span v-else-if="!hasMore && list.length" class="sentinel-text">已加载全部 {{ total }} 条</span>
      <span v-else-if="list.length" class="sentinel-text">继续下滑加载更多</span>
    </div>

    <!-- 上传弹窗 -->
    <el-dialog v-model="uploadVisible" title="上传天空照片" width="720px" destroy-on-close>
      <el-steps :active="step" align-center finish-status="success" style="margin-bottom: 22px">
        <el-step title="选择照片" />
        <el-step title="拍摄信息" />
        <el-step title="气象绑定" />
        <el-step title="完成" />
      </el-steps>

      <!-- Step 1 -->
      <div v-show="step === 0">
        <el-upload
          drag
          multiple
          :auto-upload="false"
          :show-file-list="true"
          :on-change="onFileChange"
          :limit="1"
          accept="image/*"
          class="upload-dragger"
        >
          <div v-if="!fileInfo.url">
            <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
            <div class="el-upload__text">将照片拖到此处，或 <em>点击选择</em></div>
            <div class="el-upload__tip">支持 JPG / PNG，上传后会自动解析 EXIF 拍摄时间</div>
          </div>
          <div v-else class="preview-box">
            <el-image :src="fileInfo.url" fit="contain" />
          </div>
        </el-upload>
        <el-alert
          v-if="fileInfo.exifTime || fileInfo.camera"
          :type="fileInfo.exifTime ? 'success' : 'info'"
          :closable="false"
          show-icon
          style="margin-top: 12px"
          :title="
            fileInfo.exifTime
              ? `已从照片 EXIF 读取拍摄时间：${fileInfo.exifTime}`
              : `已读取拍摄参数：${fileInfo.camera}`
          "
          :description="fileInfo.exifTime && fileInfo.camera ? `拍摄器材：${fileInfo.camera}` : ''"
        />
        <el-alert
          v-else-if="fileInfo.name"
          type="warning"
          :closable="false"
          show-icon
          style="margin-top: 12px"
          title="未能读取到 EXIF 拍摄时间，请在下一步手动选择"
        />
      </div>

      <!-- Step 2 -->
      <div v-show="step === 1">
        <el-form label-width="90px">
          <el-form-item label="标题">
            <el-input v-model="form.title" placeholder="给这张天空起个名字" />
          </el-form-item>
          <el-form-item label="描述">
            <el-input v-model="form.description" type="textarea" :rows="3" placeholder="拍摄思路、器材、参数…" />
          </el-form-item>
          <el-form-item label="拍摄时间" required>
            <el-date-picker
              v-model="form.shootTime"
              type="datetime"
              placeholder="选择拍摄时间"
              style="width: 100%"
              format="YYYY-MM-DD HH:mm:ss"
            />
          </el-form-item>
          <el-form-item label="拍摄地点">
            <div class="locate-row">
              <el-input v-model="form.cityName" placeholder="城市名，如 杭州" style="width: 180px" />
              <el-button :icon="Aim" @click="locate">浏览器定位</el-button>
              <el-button :icon="MapLocation" @click="mapPickVisible = true">地图选点</el-button>
            </div>
            <div v-if="form.latitude" class="locate-result">
              已定位：{{ form.latitude.toFixed(4) }}, {{ form.longitude.toFixed(4) }}（{{ form.cityName }}）
            </div>
            <el-alert
              v-else-if="locating"
              type="info"
              :closable="false"
              show-icon
              title="正在获取位置…"
              style="margin-top: 8px"
            />
          </el-form-item>
          <el-form-item label="标签">
            <el-select v-model="form.tags" multiple filterable allow-create placeholder="选择或输入标签" style="width: 100%">
              <el-option v-for="t in allTags" :key="t" :label="t" :value="t" />
            </el-select>
          </el-form-item>
        </el-form>
      </div>

      <!-- Step 3 -->
      <div v-show="step === 2">
        <el-alert
          type="info"
          :closable="false"
          show-icon
          title="当前为 Mock 演示模式，以下气象数据为模拟值。接入 Open-Meteo 后将由后端按拍摄时间与经纬度自动拉取真实数据。"
          style="margin-bottom: 16px"
        />
        <el-form label-width="100px">
          <el-row :gutter="12">
            <el-col v-for="f in weatherFields" :key="f.key" :span="8">
              <el-form-item :label="f.label">
                <el-input-number
                  v-model="form[f.key]"
                  :min="f.min"
                  :max="f.max"
                  :step="f.step"
                  :precision="f.precision"
                  controls-position="right"
                  style="width: 100%"
                />
              </el-form-item>
            </el-col>
          </el-row>
          <el-form-item label="能见度(米)">
            <el-slider v-model="form.visibility" :min="1000" :max="30000" :step="500" show-input />
          </el-form-item>
          <el-alert
            type="success"
            :closable="false"
            show-icon
            :title="`按当前参数，规则引擎计算的晚霞出片指数：${calcScore()} 分`"
          />
        </el-form>
      </div>

      <!-- Step 4 -->
      <div v-show="step === 3" class="success-step">
        <el-result icon="success" title="记录保存成功" :sub-title="`气象数据已绑定，晚霞出片指数 ${calcScore()} 分`">
          <template #default>
            <el-button type="primary" @click="finishAndView">查看这条记录</el-button>
            <el-button @click="finishAndNew">继续上传</el-button>
          </template>
        </el-result>
      </div>

      <template #footer>
        <div class="dialog-footer" v-if="step < 3">
          <span v-if="uploading" class="upload-progress">{{ uploadProgress }}</span>
          <el-button v-if="step > 0" :disabled="uploading" @click="step--">上一步</el-button>
          <el-button :disabled="uploading" @click="uploading ? uploadQueue?.cancel() : (uploadVisible = false)">
            {{ uploading ? '取消上传' : '取消' }}
          </el-button>
          <el-button type="primary" :loading="uploading" :disabled="step === 0 && !fileInfo.url" @click="next">
            {{ step === 2 ? '保存记录' : '下一步' }}
          </el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 地图选点（Mock 版：模拟点击城市） -->
    <el-dialog v-model="mapPickVisible" title="地图选点" width="560px">
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="接入高德地图 Key 后，此处为真实地图点选 + 逆地理编码。当前 Mock 版可直接选择城市。"
        style="margin-bottom: 14px"
      />
      <div class="city-grid">
        <el-button
          v-for="c in cities"
          :key="c"
          :type="form.cityName === c ? 'primary' : 'default'"
          @click="pickCity(c)"
        >
          {{ c }}
        </el-button>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onUnmounted, computed, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh, Search, UploadFilled, Aim, MapLocation, Star, Delete, Clock, Location } from '@element-plus/icons-vue'
import { recordApi, analysisApi } from '@/api'
import { fetchRecordsCursor } from '@/api/bff/records'
import { readExif, normalizeExifDate } from '@/utils/exif'
import { readExifExtended } from '@/utils/exifExtended'
import { UploadQueue } from '@/utils/imageCompress'
import { lqipUrl, thumbUrlOf } from '@/utils/lqip'

const router = useRouter()
const loading = ref(false)
const loadingMore = ref(false)
const list = ref([])
const total = ref(0)
const hasMore = ref(false)
const nextCursor = ref(null)
const sentinel = ref(null)
const columns = ref(3)
let observer = null
let resizeHandler = null
// T06：路由往返不重复请求——记录上次加载的筛选签名
let lastFilterKey = ''
const cities = ref([])
// T13：灯箱按顺序预览已加载记录的主图，缩略图仍用 thumbUrl
const previewUrls = computed(() => list.value.map((r) => r.imageUrl))
const hasFilter = computed(
  () =>
    !!(
      query.city ||
      query.weatherDesc ||
      query.keyword ||
      scoreRange.value[0] > 0 ||
      scoreRange.value[1] < 100 ||
      dateRange.value?.length
    )
)
const uploadVisible = ref(false)
const mapPickVisible = ref(false)
const step = ref(0)
const locating = ref(false)
const scoreRange = ref([0, 100])
const dateRange = ref([])
const fileInfo = reactive({ url: '', name: '', exifTime: '', camera: '', rawFile: null, aperture: null, shutter: null, iso: null, gpsLat: null, gpsLng: null })
const uploading = ref(false)
const uploadProgress = ref('')
let uploadQueue = null
const allTags = ['晚霞', '朝霞', '火烧云', '层积云', '积云', '卷云', '星空', '彩虹', '蓝调时刻', '云海']

const query = reactive({ page: 1, size: 12, city: '', weatherDesc: '', keyword: '' })
const form = reactive({
  title: '',
  description: '',
  shootTime: '',
  cityName: '',
  latitude: null,
  longitude: null,
  tags: [],
  temperature: 18,
  humidity: 60,
  cloudCover: 55,
  cloudLow: 15,
  cloudMid: 25,
  cloudHigh: 15,
  windSpeed: 8,
  precipitation: 0,
  visibility: 15000,
  sunrise: '',
  sunset: ''
})

const weatherFields = [
  { key: 'temperature', label: '温度℃', min: -40, max: 60, step: 1, precision: 1 },
  { key: 'humidity', label: '湿度%', min: 0, max: 100, step: 1, precision: 0 },
  { key: 'cloudCover', label: '总云量%', min: 0, max: 100, step: 1, precision: 0 },
  { key: 'cloudLow', label: '低云%', min: 0, max: 100, step: 1, precision: 0 },
  { key: 'cloudMid', label: '中云%', min: 0, max: 100, step: 1, precision: 0 },
  { key: 'cloudHigh', label: '高云%', min: 0, max: 100, step: 1, precision: 0 },
  { key: 'windSpeed', label: '风速km/h', min: 0, max: 120, step: 1, precision: 1 },
  { key: 'precipitation', label: '降水mm', min: 0, max: 60, step: 1, precision: 1 }
]

function scoreBg(score) {
  if (score >= 80) return 'rgba(22,163,74,0.92)'
  if (score >= 60) return 'rgba(59,130,246,0.92)'
  if (score >= 40) return 'rgba(245,158,11,0.92)'
  return 'rgba(148,163,184,0.92)'
}

function weatherTagType(w) {
  return { 晴: 'warning', 多云: 'primary', 阴: 'info', 雨: 'success' }[w] || 'info'
}

function calcScore() {
  const combo = Math.min(form.cloudHigh * 0.55 + form.cloudMid * 0.45, 100)
  const windScore = form.windSpeed <= 15 ? 100 - form.windSpeed * 2 : Math.max(0, 70 - (form.windSpeed - 15) * 4)
  const s =
    combo * 0.45 +
    Math.max(0, 100 - form.precipitation * 40) * 0.25 +
    windScore * 0.15 +
    Math.min(form.visibility / 20000, 1) * 100 * 0.15
  return Math.round(Math.min(100, Math.max(0, s)))
}

/** 当前筛选条件（游标分页） */
function filterParams() {
  return {
    size: query.size,
    cityName: query.city || undefined,
    weatherDesc: query.weatherDesc || undefined,
    keyword: query.keyword || undefined,
    minScore: scoreRange.value[0],
    maxScore: scoreRange.value[1],
    startDate: dateRange.value?.[0] || undefined,
    endDate: dateRange.value?.[1] || undefined
  }
}

/** 首次/筛选变更后加载（重置游标，不重复请求由 filterKey 保证） */
async function load() {
  const key = JSON.stringify(filterParams())
  if (key === lastFilterKey && list.value.length) return // 路由往返：条件未变则不重复拉
  lastFilterKey = key
  loading.value = true
  try {
    const res = await fetchRecordsCursor(filterParams())
    list.value = res.list || []
    nextCursor.value = res.nextCursor
    hasMore.value = !!res.hasMore
    total.value = res.total ?? list.value.length
    // 城市列表从本页数据推断，不再拉全量 500 条
    if (!cities.value.length) {
      cities.value = [...new Set(list.value.map((i) => i.cityName).filter(Boolean))]
    }
    await nextTick()
    observeSentinel()
  } finally {
    loading.value = false
  }
}

/** 触底加载下一页（游标增量，绝不拉全量） */
async function loadMore() {
  if (loadingMore.value || !hasMore.value || !nextCursor.value) return
  loadingMore.value = true
  try {
    const res = await fetchRecordsCursor({ ...filterParams(), cursor: nextCursor.value })
    // 去重合并（路由往返或快滑时防止重复 key）
    const ids = new Set(list.value.map((r) => r.id))
    const fresh = (res.list || []).filter((r) => !ids.has(r.id))
    list.value = list.value.concat(fresh)
    nextCursor.value = res.nextCursor
    hasMore.value = !!res.hasMore
  } finally {
    loadingMore.value = false
  }
}

function search() {
  query.page = 1
  list.value = []
  lastFilterKey = ''
  load()
}

function reset() {
  query.city = ''
  query.weatherDesc = ''
  query.keyword = ''
  scoreRange.value = [0, 100]
  dateRange.value = []
  search()
}

/** LQIP：用轻量缩略图做占位（400px 缩略图本身即低质预览） */
function lqip(r) {
  return r.imageUrl ? lqipUrl(r.imageUrl) : ''
}
function onImgLoad(r, e) {
  e.target.style.backgroundImage = ''
}

/** 响应式列数：窄屏 2 列、中屏 3 列、宽屏 4 列 */
function calcColumns() {
  const w = window.innerWidth
  columns.value = w < 768 ? 2 : w < 1280 ? 3 : 4
}

/** IntersectionObserver 触底自动加载；卸载必须 disconnect */
function observeSentinel() {
  if (observer) observer.disconnect()
  if (!sentinel.value) return
  observer = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) loadMore()
  }, { rootMargin: '200px' })
  observer.observe(sentinel.value)
}

async function like(r) {
  const res = await recordApi.toggleLike(r.id)
  r.likeCount = res.data.likeCount
  ElMessage.success(res.data.liked ? '已点赞' : '已取消点赞')
}

async function remove(r) {
  await recordApi.deleteRecord(r.id)
  ElMessage.success('删除成功')
  load()
}

function openUpload() {
  step.value = 0
  if (fileInfo.url) URL.revokeObjectURL(fileInfo.url)
  Object.assign(fileInfo, { url: '', name: '', exifTime: '', camera: '', rawFile: null, aperture: null, shutter: null, iso: null, gpsLat: null, gpsLng: null })
  Object.assign(form, {
    title: '',
    description: '',
    shootTime: '',
    cityName: '',
    latitude: null,
    longitude: null,
    tags: []
  })
  uploadVisible.value = true
}

// 真实 EXIF 解析：读取拍摄时间、机型与分辨率，失败则回退为当前时间
async function onFileChange(file) {
  if (!file?.raw) return
  fileInfo.rawFile = file.raw
  if (fileInfo.url) URL.revokeObjectURL(fileInfo.url)
  fileInfo.url = URL.createObjectURL(file.raw)
  fileInfo.name = file.name
  fileInfo.exifTime = ''
  fileInfo.camera = ''
  Object.assign(fileInfo, { aperture: null, shutter: null, iso: null, gpsLat: null, gpsLng: null })
  form.title = file.name.replace(/\.[^.]+$/, '')

  // 先给个当前时间占位，避免用户面对空白输入框
  form.shootTime = formatNow(new Date())

  const [exif, ext] = await Promise.all([readExif(file.raw), readExifExtended(file.raw)])
  const time = normalizeExifDate(exif.dateTime)
  if (time) {
    fileInfo.exifTime = time
    form.shootTime = time
  }
  if (exif.model) {
    fileInfo.camera = [exif.make, exif.model].filter(Boolean).join(' ')
  }
  // 扩展 EXIF：光圈/快门/ISO/GPS，写入元数据随记录保存
  fileInfo.aperture = ext.aperture
  fileInfo.shutter = ext.shutter
  fileInfo.iso = ext.iso
  fileInfo.gpsLat = ext.gpsLat
  fileInfo.gpsLng = ext.gpsLng
  if (ext.gpsLat != null && ext.gpsLng != null && !form.latitude) {
    form.latitude = ext.gpsLat
    form.longitude = ext.gpsLng
  }
}

function formatNow(d) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(
    d.getMinutes()
  )}:00`
}

const CITY_COORDS = {
  北京: [39.9042, 116.4074],
  上海: [31.2304, 121.4737],
  杭州: [30.2741, 120.1551],
  成都: [30.5728, 104.0668],
  广州: [23.1291, 113.2644],
  西安: [34.3416, 108.9398],
  武汉: [30.5928, 114.3055],
  青岛: [36.0671, 120.3826],
  昆明: [25.0389, 102.7183],
  厦门: [24.4798, 118.0894]
}

function locate() {
  locating.value = true
  if (!navigator.geolocation) {
    ElMessage.warning('当前浏览器不支持定位，已回退到默认城市')
    form.cityName = '杭州'
    const c = CITY_COORDS['杭州']
    form.latitude = c[0]
    form.longitude = c[1]
    locating.value = false
    return
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      form.latitude = pos.coords.latitude
      form.longitude = pos.coords.longitude
      const hit = Object.keys(CITY_COORDS).find((c) => {
        const d = Math.hypot(CITY_COORDS[c][0] - form.latitude, CITY_COORDS[c][1] - form.longitude)
        return d < 2
      })
      form.cityName = hit || '当前位置'
      ElMessage.success('定位成功')
      locating.value = false
    },
    () => {
      ElMessage.warning('定位失败，请手动选择城市')
      locating.value = false
    },
    { timeout: 5000 }
  )
}

function pickCity(c) {
  form.cityName = c
  form.latitude = CITY_COORDS[c][0]
  form.longitude = CITY_COORDS[c][1]
  mapPickVisible.value = false
}

async function next() {
  if (step.value === 1 && !form.shootTime) {
    ElMessage.warning('请选择拍摄时间')
    return
  }
  if (step.value === 1 && !form.cityName) {
    ElMessage.warning('请填写拍摄地点')
    return
  }
  if (step.value === 2) {
    await submitUpload()
    return
  }
  step.value++
}

/** T07：Worker 压缩 → FormData 上传 → 记录落库（含 EXIF 元数据） */
async function submitUpload() {
  if (!fileInfo.rawFile) {
    ElMessage.warning('请选择要上传的照片')
    return
  }
  uploading.value = true
  uploadProgress.value = '正在压缩图片…'
  try {
    uploadQueue = new UploadQueue(3, 2)
    const meta = {
      ...form,
      aperture: fileInfo.aperture, shutter: fileInfo.shutter, iso: fileInfo.iso,
      gpsLat: fileInfo.gpsLat, gpsLng: fileInfo.gpsLng
    }
    const results = await uploadQueue.run([{ file: fileInfo.rawFile, meta }], async (_task, main, signal) => {
      uploadProgress.value = '正在上传…'
      const fd = new FormData()
      fd.append('file', new File([main], fileInfo.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp' }))
      fd.append('meta', JSON.stringify(meta))
      const res = await recordApi.createRecord(fd)
      if (signal.aborted) throw new Error('已取消')
      return { ok: true, recordId: res.data?.id }
    })
    if (!results[0]?.ok) throw new Error(results[0]?.error || '上传失败')
    lastCreatedId.value = results[0].recordId
    step.value = 3
    ElMessage.success('上传成功')
  } catch (err) {
    ElMessage.error(err?.message || '上传失败，请重试')
  } finally {
    uploading.value = false
    uploadProgress.value = ''
    uploadQueue = null
  }
}

const lastCreatedId = ref(null)

function finishAndView() {
  uploadVisible.value = false
  router.push(`/records/${lastCreatedId.value}`)
  search()
}

function finishAndNew() {
  uploadVisible.value = false
  search()
  openUpload()
}

onMounted(async () => {
  calcColumns()
  resizeHandler = () => calcColumns()
  window.addEventListener('resize', resizeHandler, { passive: true })
  void analysisApi.getSummary().catch(() => {})
  await load()
})

onUnmounted(() => {
  // T06：组件卸载必须 disconnect，路由往返不重复请求
  if (observer) { observer.disconnect(); observer = null }
  if (resizeHandler) { window.removeEventListener('resize', resizeHandler); resizeHandler = null }
})
</script>

<style scoped lang="scss">
.filter-bar {
  background: #fff;
  border: 1px solid var(--sk-border);
  border-radius: var(--sk-radius);
  padding: 12px 14px;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.score-filter {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 8px;

  .label {
    font-size: 13px;
    color: var(--sk-text-secondary);
    white-space: nowrap;
  }
}

.record-grid {
  display: grid;
  grid-template-columns: repeat(var(--masonry-cols, 3), minmax(0, 1fr));
  gap: 16px;
  min-height: 200px;
}

.record-card {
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

.card-img {
  position: relative;
  background: #e5e7eb;

  /* T06：固定宽高比减少 CLS；T13：el-image 列表用 thumb，灯箱用主图 */
  .card-photo {
    width: 100%;
    height: auto;
    aspect-ratio: 400 / 250;
    display: block;
    background-size: cover;
    background-position: center;

    :deep(.el-image__inner) {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }
}

.scroll-sentinel {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 48px;
  margin-top: 12px;
  color: var(--sk-text-secondary, #94a3b8);
  font-size: 13px;
}

.score-badge {
  position: absolute;
  right: 8px;
  top: 8px;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 10px;
  backdrop-filter: blur(2px);
}

.featured-tag {
  position: absolute;
  left: 0;
  top: 8px;
  background: #f59e0b;
  color: #fff;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 0 10px 10px 0;
}

.card-body {
  padding: 12px 14px;
}

.card-title {
  font-size: 14px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 6px;
}

.card-meta {
  display: flex;
  gap: 14px;
  font-size: 12px;
  color: var(--sk-text-secondary);
  margin-bottom: 8px;

  span {
    display: flex;
    align-items: center;
    gap: 3px;
  }
}

.card-weather {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--sk-text-secondary);
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.card-tags {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
}

.card-actions {
  border-top: 1px solid var(--sk-border);
  padding: 6px 12px;
  display: flex;
  justify-content: flex-end;
  gap: 4px;
}

.pager {
  margin-top: 18px;
  display: flex;
  justify-content: center;
}

.upload-dragger {
  :deep(.el-upload-dragger) {
    padding: 26px;
  }
}

.preview-box {
  height: 260px;
  display: flex;
  align-items: center;
  justify-content: center;

  .el-image {
    max-width: 100%;
    max-height: 100%;
  }
}

.locate-row {
  display: flex;
  gap: 8px;
}

.locate-result {
  margin-top: 6px;
  font-size: 12px;
  color: var(--sk-primary);
}

.city-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 10px;
}

.success-step {
  padding: 0;
}

.upload-progress {
  float: left;
  line-height: 32px;
  color: #409eff;
  font-size: 13px;
}
</style>
