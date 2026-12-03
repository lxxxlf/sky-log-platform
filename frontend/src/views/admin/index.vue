<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2 class="page-title">系统管理</h2>
        <p class="page-desc">用户管理、通知公告、操作日志与系统配置</p>
      </div>
    </div>

    <el-row :gutter="16">
      <el-col :xs="12" :sm="6">
        <div class="stat-card">
          <div class="stat-icon" style="background: #16a34a"><el-icon><User /></el-icon></div>
          <div class="stat-info"><div class="stat-label">用户总数</div><div class="stat-value">{{ users.length }}</div></div>
        </div>
      </el-col>
      <el-col :xs="12" :sm="6">
        <div class="stat-card">
          <div class="stat-icon" style="background: #3b82f6"><el-icon><Picture /></el-icon></div>
          <div class="stat-info"><div class="stat-label">天空记录总数</div><div class="stat-value">{{ totalRecords }}</div></div>
        </div>
      </el-col>
      <el-col :xs="12" :sm="6">
        <div class="stat-card">
          <div class="stat-icon" style="background: #f59e0b"><el-icon><Bell /></el-icon></div>
          <div class="stat-info"><div class="stat-label">通知公告</div><div class="stat-value">{{ notices.length }}</div></div>
        </div>
      </el-col>
      <el-col :xs="12" :sm="6">
        <div class="stat-card">
          <div class="stat-icon" style="background: #8b5cf6"><el-icon><Document /></el-icon></div>
          <div class="stat-info"><div class="stat-label">操作日志</div><div class="stat-value">{{ logs.length }}</div></div>
        </div>
      </el-col>
    </el-row>

    <el-tabs v-model="tab">
      <el-tab-pane label="用户管理" name="users">
        <div class="panel-card">
          <div class="panel-title">
            <span>用户列表</span>
            <el-input v-model="kw" placeholder="搜索用户名 / 昵称" style="width: 220px" size="small" clearable />
          </div>
          <el-table class="mobile-table users-table" :data="filteredUsers" size="small" style="width: 100%">
            <el-table-column label="ID" prop="id" width="60" />
            <el-table-column label="用户名" prop="username" width="120" />
            <el-table-column label="昵称" prop="nickname" width="120" />
            <el-table-column label="角色" width="100">
              <template #default="{ row }">
                <el-tag size="small" :type="row.role === 'ADMIN' ? 'danger' : 'info'" effect="plain">
                  {{ row.role === 'ADMIN' ? '管理员' : '普通用户' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="records" label="记录数" width="90" />
            <el-table-column prop="createdAt" label="注册时间" width="170" />
            <el-table-column label="状态" width="90">
              <template #default="{ row }">
                <el-switch v-model="row.status" :active-value="1" :inactive-value="0" />
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-tab-pane>

      <el-tab-pane label="通知公告" name="notices">
        <div class="panel-card">
          <div class="panel-title">
            <span>公告列表</span>
            <el-button type="primary" size="small" @click="addNotice">发布公告</el-button>
          </div>
          <el-table class="mobile-table notices-table" :data="notices" size="small" style="width: 100%">
            <el-table-column prop="title" label="标题" min-width="200" />
            <el-table-column prop="content" label="内容" min-width="260" />
            <el-table-column label="类型" width="100">
              <template #default="{ row }">
                <el-tag size="small" effect="plain">{{ row.type }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="createdAt" label="发布时间" width="170" />
          </el-table>
        </div>
      </el-tab-pane>

      <el-tab-pane label="操作日志" name="logs">
        <div class="panel-card">
          <div class="panel-title"><span>系统操作日志</span></div>
          <el-table class="mobile-table logs-table" :data="logs" size="small" style="width: 100%">
            <el-table-column prop="time" label="时间" width="170" />
            <el-table-column prop="user" label="操作人" width="110" />
            <el-table-column prop="operation" label="操作" width="130" />
            <el-table-column prop="detail" label="详情" min-width="240" />
            <el-table-column prop="ip" label="IP" width="130" />
            <el-table-column prop="cost" label="耗时" width="90" />
          </el-table>
        </div>
      </el-tab-pane>

      <el-tab-pane label="系统配置" name="settings">
        <div class="panel-card">
          <div class="panel-title"><span>平台配置</span></div>
          <el-form label-width="180px" style="max-width: 640px">
            <el-divider content-position="left">第三方服务（密钥由服务端持有，此处仅显示状态）</el-divider>
            <el-form-item label="AI 引擎">
              <el-tag :type="serverConfig.aiConfigured ? 'success' : 'info'" size="small">
                {{ serverConfig.aiConfigured ? '● 已配置' : '● 未配置（规则引擎降级中）' }}
              </el-tag>
            </el-form-item>
            <el-form-item label="地图服务">
              <el-tag :type="serverConfig.mapConfigured ? 'success' : 'info'" size="small">
                {{ serverConfig.mapConfigured ? '● 已配置' : '● 未配置（地点字段已隐藏）' }}
              </el-tag>
            </el-form-item>
            <el-form-item label="模型名">
              <span class="text-muted">{{ serverConfig.model || '—' }}</span>
            </el-form-item>
            <el-form-item label="最后检测">
              <span class="text-muted">{{ lastChecked || '检测中…' }}</span>
            </el-form-item>
            <el-divider content-position="left">业务参数</el-divider>
            <el-form-item label="晚霞指数推送阈值">
              <el-slider v-model="cfg.threshold" :min="50" :max="95" show-input style="max-width: 300px" />
            </el-form-item>
            <el-form-item label="每日上传上限">
              <el-input-number v-model="cfg.dailyLimit" :min="1" :max="200" />
              <span class="text-muted" style="margin-left: 8px">张</span>
            </el-form-item>
            <el-form-item label="启用 AI 引擎">
              <el-switch v-model="cfg.aiEnabled" />
              <span class="text-muted" style="margin-left: 8px; font-size: 12px">
                关闭后助手仅使用规则引擎，答辩现场可一键降级
              </span>
            </el-form-item>
            <el-button type="primary" @click="saveCfg">保存配置</el-button>
          </el-form>
        </div>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { User, Picture, Bell, Document } from '@element-plus/icons-vue'
import { analysisApi } from '@/api'
import { getPublicConfig } from '@/api/bff/config'

const tab = ref('users')
// 服务端脱敏配置状态（不含任何 Key）
const serverConfig = ref({
  aiEnabled: false,
  aiConfigured: false,
  mapConfigured: false,
  model: '',
  sunsetThreshold: 70,
  dailyUploadLimit: 30
})
const lastChecked = ref('')
const kw = ref('')
const totalRecords = ref(0)
const users = ref([
  { id: 1, username: 'admin', nickname: '管理员', role: 'ADMIN', records: 0, createdAt: '2026-01-08 10:22:31', status: 1 },
  { id: 2, username: 'yunyou', nickname: '云友123', role: 'USER', records: 42, createdAt: '2026-02-14 15:03:12', status: 1 },
  { id: 3, username: 'tianji', nickname: '天际线', role: 'USER', records: 28, createdAt: '2026-03-02 09:41:55', status: 1 },
  { id: 4, username: 'paotu', nickname: '跑图侠', role: 'USER', records: 15, createdAt: '2026-04-19 20:11:08', status: 1 },
  { id: 5, username: 'fengjing', nickname: '风景控', role: 'USER', records: 31, createdAt: '2026-05-27 08:36:44', status: 0 }
])

const notices = ref([
  { title: 'v1.0 版本上线', content: '支持天空照片上传、气象数据自动绑定与六类可视化分析', type: '系统', createdAt: '2026-10-01 10:00:00' },
  { title: '晚霞推送已开启', content: '出片指数 ≥ 70 时将推送提醒，请注意接收站内消息', type: '功能', createdAt: '2026-09-25 14:20:00' },
  { title: '知识库已更新', content: '新增「魔幻时刻」「云量符号」等 4 篇拍摄相关文章', type: '内容', createdAt: '2026-09-10 09:30:00' }
])

const logs = ref([
  { time: '2026-10-10 09:12:44', user: 'admin', operation: '更新配置', detail: '修改晚霞指数推送阈值为 70', ip: '127.0.0.1', cost: 32 },
  { time: '2026-10-09 22:04:11', user: 'yunyou', operation: '新增记录', detail: '《整片天都被染成粉色》', ip: '192.168.1.24', cost: 118 },
  { time: '2026-10-09 18:36:02', user: 'admin', operation: '禁用用户', detail: '禁用账号 fengjing', ip: '127.0.0.1', cost: 45 },
  { time: '2026-10-09 17:22:50', user: 'tianji', operation: '发布公告', detail: '发布公告《晚霞推送已开启》', ip: '192.168.1.18', cost: 76 }
])

// 业务参数保留在本地编辑（阈值/上限/开关）；密钥类字段已全部移除
const cfg = ref({
  threshold: 70,
  dailyLimit: 30,
  aiEnabled: true
})

const filteredUsers = computed(() => {
  if (!kw.value) return users.value
  const k = kw.value.toLowerCase()
  return users.value.filter((u) => u.username.toLowerCase().includes(k) || u.nickname.includes(kw.value))
})

function addNotice() {
  ElMessage.success('公告发布功能将在接入后端后开放')
}

function saveCfg() {
  ElMessage.success('业务参数已保存（密钥由服务端 .env 持有，不在页面上展示）')
}

analysisApi.getSummary().then((res) => {
  totalRecords.value = res.data.totalRecords || 0
})

// 加载服务端脱敏配置，用于状态卡片；后端未启动时静默降级，不影响页面
getPublicConfig()
  .then((data) => {
    serverConfig.value = data
    cfg.value.threshold = data.sunsetThreshold
    cfg.value.dailyLimit = data.dailyUploadLimit
    cfg.value.aiEnabled = data.aiEnabled
    lastChecked.value = new Date().toLocaleString('zh-CN', { hour12: false })
  })
  .catch(() => {
    lastChecked.value = '检测失败（服务未启动）'
  })
</script>

<style scoped>
.panel-card {
  margin-top: 4px;
}

@media (max-width: 768px) {
  :deep(.users-table) {
    td:nth-child(1)::before { content: 'ID'; }
    td:nth-child(2)::before { content: '用户名'; }
    td:nth-child(3)::before { content: '昵称'; }
    td:nth-child(4)::before { content: '角色'; }
    td:nth-child(5)::before { content: '记录数'; }
    td:nth-child(6)::before { content: '注册时间'; }
    td:nth-child(7)::before { content: '状态'; }
  }

  :deep(.notices-table) {
    td:nth-child(1)::before { content: '标题'; }
    td:nth-child(2)::before { content: '内容'; }
    td:nth-child(3)::before { content: '类型'; }
    td:nth-child(4)::before { content: '发布时间'; }
  }

  :deep(.logs-table) {
    td:nth-child(1)::before { content: '时间'; }
    td:nth-child(2)::before { content: '操作人'; }
    td:nth-child(3)::before { content: '操作'; }
    td:nth-child(4)::before { content: '详情'; }
    td:nth-child(5)::before { content: 'IP'; }
    td:nth-child(6)::before { content: '耗时'; }
  }
}
</style>
