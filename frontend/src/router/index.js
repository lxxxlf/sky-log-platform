import { createRouter, createWebHashHistory } from 'vue-router'
import { useUserStore } from '@/store/user'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/Login.vue'),
    meta: { public: true, title: '登录' }
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('@/views/Register.vue'),
    meta: { public: true, title: '注册' }
  },
  {
    path: '/',
    component: () => import('@/layouts/BasicLayout.vue'),
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/dashboard/index.vue'),
        meta: { title: '概览首页', icon: 'Odometer' }
      },
      {
        path: 'records',
        name: 'SkyAlbum',
        component: () => import('@/views/records/index.vue'),
        meta: { title: '天空相册', icon: 'Picture' }
      },
      {
        path: 'records/:id',
        name: 'RecordDetail',
        component: () => import('@/views/records/detail.vue'),
        meta: { title: '记录详情', hidden: true }
      },
      {
        path: 'timeline',
        name: 'Timeline',
        component: () => import('@/views/records/timeline.vue'),
        meta: { title: '时间轴相册', icon: 'Clock' }
      },
      {
        path: 'checkin',
        name: 'Checkin',
        component: () => import('@/views/records/checkin.vue'),
        meta: { title: '打卡热力图', icon: 'Calendar' }
      },
      {
        path: 'points',
        name: 'Points',
        component: () => import('@/views/points/index.vue'),
        meta: { title: '我的拍摄点', icon: 'Location' }
      },
      {
        path: 'analysis',
        name: 'Analysis',
        component: () => import('@/views/analysis/index.vue'),
        meta: { title: '云量趋势', icon: 'TrendCharts' }
      },
      {
        path: 'analysis/weather',
        name: 'AnalysisWeather',
        component: () => import('@/views/analysis/weather.vue'),
        meta: { title: '阴晴占比', icon: 'PieChart' }
      },
      {
        path: 'analysis/heatmap',
        name: 'AnalysisHeatmap',
        component: () => import('@/views/analysis/heatmap.vue'),
        meta: { title: '月度热力矩阵', icon: 'Grid' }
      },
      {
        path: 'analysis/scatter',
        name: 'AnalysisScatter',
        component: () => import('@/views/analysis/scatter.vue'),
        meta: { title: '相关性分析', icon: 'DataAnalysis' }
      },
      {
        path: 'analysis/best',
        name: 'AnalysisBest',
        component: () => import('@/views/analysis/best.vue'),
        meta: { title: '最佳拍摄日', icon: 'Trophy' }
      },
      {
        path: 'report',
        name: 'AnnualReport',
        component: () => import('@/views/report/index.vue'),
        meta: { title: '年度天空报告', icon: 'Medal' }
      },
      {
        path: 'square',
        name: 'Square',
        component: () => import('@/views/square/index.vue'),
        meta: { title: '天空广场', icon: 'Sunny' }
      },
      {
        path: 'assistant',
        name: 'Assistant',
        component: () => import('@/views/assistant/index.vue'),
        meta: { title: '智能助手', icon: 'MagicStick' }
      },
      {
        path: 'knowledge',
        name: 'Knowledge',
        component: () => import('@/views/knowledge/index.vue'),
        meta: { title: '天空知识库', icon: 'Reading' }
      },
      {
        path: 'share',
        name: 'Share',
        component: () => import('@/views/share/index.vue'),
        meta: { title: '分享中心', icon: 'Share' }
      },
      {
        path: 'profile',
        name: 'Profile',
        component: () => import('@/views/profile/index.vue'),
        meta: { title: '个人中心', icon: 'User' }
      },
      {
        path: 'admin',
        name: 'Admin',
        component: () => import('@/views/admin/index.vue'),
        meta: { title: '系统管理', icon: 'Setting', role: 'ADMIN' }
      }
    ]
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/views/NotFound.vue'),
    meta: { public: true }
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

router.beforeEach((to, from, next) => {
  document.title = to.meta.title ? `${to.meta.title} · 天空状态记录平台` : '天空状态记录与可视化平台'
  if (to.meta.public) return next()
  const store = useUserStore()
  if (!store.isLogin) return next('/login')
  if (to.meta.role && to.meta.role !== store.user?.role) return next('/dashboard')
  next()
})

export default router
