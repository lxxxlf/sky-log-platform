<template>
  <!-- T13：≤768px 侧栏收进抽屉，主内容不再被固定宽度挤压 -->
  <el-drawer
    v-if="isMobile"
    v-model="drawerVisible"
    direction="ltr"
    size="240px"
    :with-header="false"
    class="mobile-drawer"
    append-to-body
  >
    <div class="aside drawer-aside">
      <div class="logo" @click="goHome">
        <div class="logo-icon">☁</div>
        <div class="logo-text">
          <div class="logo-title">天空观测台</div>
          <div class="logo-sub">Sky Log Platform</div>
        </div>
      </div>

      <el-scrollbar class="menu-scroll">
        <el-menu
          :default-active="route.path"
          :collapse="false"
          :collapse-transition="false"
          unique-opened
          background-color="#1f2937"
          text-color="#c9d1d9"
          active-text-color="#ffffff"
          router
          @select="drawerVisible = false"
        >
          <template v-for="group in menuGroups" :key="`m-${group.title}`">
            <div class="menu-group">{{ group.title }}</div>
            <el-menu-item v-for="item in group.items" :key="item.path" :index="item.path">
              <el-icon><component :is="item.icon" /></el-icon>
              <template #title>{{ item.title }}</template>
            </el-menu-item>
          </template>
        </el-menu>
      </el-scrollbar>
    </div>
  </el-drawer>

  <el-container class="layout">
    <el-aside v-if="!isMobile" :width="collapsed ? '64px' : '220px'" class="aside">
      <div class="logo" @click="router.push('/dashboard')">
        <div class="logo-icon">☁</div>
        <div v-if="!collapsed" class="logo-text">
          <div class="logo-title">天空观测台</div>
          <div class="logo-sub">Sky Log Platform</div>
        </div>
      </div>

      <el-scrollbar class="menu-scroll">
        <el-menu
          :default-active="route.path"
          :collapse="collapsed"
          :collapse-transition="false"
          unique-opened
          background-color="#1f2937"
          text-color="#c9d1d9"
          active-text-color="#ffffff"
          router
        >
          <template v-for="group in menuGroups" :key="group.title">
            <div v-if="!collapsed" class="menu-group">{{ group.title }}</div>
            <el-menu-item v-for="item in group.items" :key="item.path" :index="item.path">
              <el-icon><component :is="item.icon" /></el-icon>
              <template #title>{{ item.title }}</template>
            </el-menu-item>
          </template>
        </el-menu>
      </el-scrollbar>
    </el-aside>

    <el-container>
      <el-header class="header">
        <div class="header-left">
          <el-icon v-if="isMobile" class="collapse-btn" @click="drawerVisible = true">
            <Fold />
          </el-icon>
          <el-icon v-else class="collapse-btn" @click="collapsed = !collapsed">
            <Expand v-if="collapsed" />
            <Fold v-else />
          </el-icon>
          <el-breadcrumb separator="/">
            <el-breadcrumb-item v-for="(item, i) in breadcrumbs" :key="i">{{ item }}</el-breadcrumb-item>
          </el-breadcrumb>
        </div>
        <div class="header-right">
          <el-tag v-if="USE_MOCK" type="warning" size="small" effect="plain">Mock 演示模式</el-tag>
          <el-tooltip content="搜索记录" placement="bottom">
            <el-icon class="header-icon" @click="router.push('/records')"><Search /></el-icon>
          </el-tooltip>
          <el-badge :value="3" class="notice-badge">
            <el-icon class="header-icon"><Bell /></el-icon>
          </el-badge>
          <el-divider direction="vertical" />
          <el-dropdown @command="onCommand">
            <div class="user-chip">
              <el-avatar :size="30" :src="userStore.user?.avatar">
                {{ userStore.nickname.charAt(0) }}
              </el-avatar>
              <span class="user-name">{{ userStore.nickname }}</span>
              <el-icon><CaretBottom /></el-icon>
            </div>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="profile">个人中心</el-dropdown-item>
                <el-dropdown-item command="report">年度报告</el-dropdown-item>
                <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>

      <el-main class="main">
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/store/user'
import { USE_MOCK } from '@/api'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const collapsed = ref(false)
const isMobile = ref(false)
const drawerVisible = ref(false)

function updateViewport() {
  isMobile.value = window.innerWidth <= 768
  if (!isMobile.value) drawerVisible.value = false
}

function goHome() {
  drawerVisible.value = false
  router.push('/dashboard')
}

onMounted(() => {
  updateViewport()
  window.addEventListener('resize', updateViewport, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateViewport)
})

const menuGroups = computed(() => {
  const all = router.getRoutes().filter((r) => r.meta?.title && !r.meta.hidden && r.path.startsWith('/'))
  const order = ['概览首页', '天空相册', '时间轴相册', '打卡热力图', '我的拍摄点']
  const analysis = ['云量趋势', '阴晴占比', '月度热力矩阵', '相关性分析', '最佳拍摄日']
  const groups = [
    { title: '', items: all.filter((r) => order.includes(r.meta.title)).map(norm) },
    { title: '数据分析', items: all.filter((r) => analysis.includes(r.meta.title)).map(norm) },
    {
      title: '发现与分享',
      items: all
        .filter((r) => ['天空广场', '智能助手', '天空知识库', '分享中心', '年度天空报告'].includes(r.meta.title))
        .map(norm)
    },
    { title: '我的', items: all.filter((r) => r.meta.title === '个人中心').map(norm) }
  ]
  if (userStore.isAdmin) {
    groups.push({ title: '管理', items: all.filter((r) => r.meta.title === '系统管理').map(norm) })
  }
  return groups.filter((g) => g.items.length)
})

function norm(r) {
  return { path: r.path, title: r.meta.title, icon: r.meta.icon || 'Menu' }
}

const breadcrumbs = computed(() => {
  const all = router.getRoutes()
  const seg = route.path.split('/').filter(Boolean)
  const out = ['首页']
  let acc = ''
  seg.forEach((s) => {
    acc += '/' + s
    const found = all.find((r) => r.path === acc)
    if (found?.meta?.title) out.push(found.meta.title)
  })
  return out
})

function onCommand(cmd) {
  if (cmd === 'logout') {
    userStore.logout()
    router.push('/login')
  } else if (cmd === 'profile') router.push('/profile')
  else if (cmd === 'report') router.push('/report')
}
</script>

<style scoped lang="scss">
.layout {
  height: 100vh;
}

.aside {
  background: #1f2937;
  transition: width 0.2s;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.logo {
  height: 60px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 18px;
  cursor: pointer;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  flex-shrink: 0;

  .logo-icon {
    width: 32px;
    height: 32px;
    border-radius: 8px;
    background: linear-gradient(135deg, #16a34a, #22c55e);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 18px;
    color: #fff;
    flex-shrink: 0;
  }

  .logo-title {
    color: #fff;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.2;
  }

  .logo-sub {
    color: #6b7280;
    font-size: 11px;
  }
}

.menu-scroll {
  flex: 1;
  height: calc(100vh - 60px);
}

.menu-group {
  padding: 14px 20px 6px;
  font-size: 11px;
  color: #6b7280;
  letter-spacing: 1px;
}

.mobile-drawer {
  :deep(.el-drawer__body) {
    padding: 0;
  }

  .drawer-aside {
    height: 100%;
  }
}

:deep(.el-menu) {
  border-right: none;
}

:deep(.el-menu-item) {
  height: 44px;
  line-height: 44px;
  margin: 2px 8px;
  border-radius: 6px;
  font-size: 14px;

  &:hover {
    background: rgba(255, 255, 255, 0.06) !important;
  }
}

:deep(.el-menu-item.is-active) {
  background: var(--sk-primary) !important;
  font-weight: 500;
}

.header {
  height: 60px;
  background: #fff;
  border-bottom: 1px solid var(--sk-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 18px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.collapse-btn {
  font-size: 19px;
  cursor: pointer;
  color: #4b5563;

  &:hover {
    color: var(--sk-primary);
  }
}

.header-right {
  display: flex;
  align-items: center;
  gap: 14px;
}

.header-icon {
  font-size: 18px;
  cursor: pointer;
  color: #4b5563;

  &:hover {
    color: var(--sk-primary);
  }
}

.user-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  outline: none;

  .user-name {
    font-size: 14px;
  }
}

.notice-badge :deep(.el-badge__content) {
  top: 8px;
  right: 12px;
}

.main {
  background: var(--sk-page-bg);
  padding: 0;
  overflow-y: auto;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.15s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (max-width: 768px) {
  .header {
    padding: 0 12px;
  }

  .header-left {
    gap: 8px;
  }

  .user-name,
  .notice-badge {
    display: none;
  }
}
</style>
