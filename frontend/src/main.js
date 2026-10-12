import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'

import App from './App.vue'
import router from './router'
import './styles/index.scss'
import { registerIcons } from '@/utils/icons'

const app = createApp(App)

// 图标按需注册：图标包有几百个，全量注册会把它们全打进产物，
// 而项目实际只用到下面这些（见 utils/icons.js）
registerIcons(app)

// Element Plus 组件全量注册：项目实际用到了 40 种组件
// （el-table / el-date-picker / el-upload / el-tabs 等），
// 几乎覆盖库的全部常用部分，改按需引入收益有限、
// 却要逐页改造模板，风险不划算
app.use(createPinia())
app.use(router)
app.use(ElementPlus, { locale: zhCn })
app.mount('#app')
