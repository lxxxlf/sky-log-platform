/**
 * Element Plus 图标按需注册
 *
 * @element-plus/icons-vue 里有几百个图标组件，全量 Object.entries 注册
 * 会把它们全部打进产物。项目中实际只用到 29 个，这里显式列出。
 *
 * 新增页面用到新图标时，往 ICONS 里加一行即可。
 */
import {
  Aim,
  ArrowRight,
  Avatar,
  Bell,
  CaretBottom,
  Clock,
  CopyDocument,
  Cpu,
  Delete,
  Document,
  Download,
  Expand,
  Fold,
  Loading,
  Location,
  Lock,
  MagicStick,
  MapLocation,
  Picture,
  Plus,
  Printer,
  Promotion,
  Refresh,
  Search,
  Star,
  StarFilled,
  UploadFilled,
  User,
  View
} from '@element-plus/icons-vue'

const ICONS = {
  Aim,
  ArrowRight,
  Avatar,
  Bell,
  CaretBottom,
  Clock,
  CopyDocument,
  Cpu,
  Delete,
  Document,
  Download,
  Expand,
  Fold,
  Loading,
  Location,
  Lock,
  MagicStick,
  MapLocation,
  Picture,
  Plus,
  Printer,
  Promotion,
  Refresh,
  Search,
  Star,
  StarFilled,
  UploadFilled,
  User,
  View
}

/** 把清单里的图标注册为全局组件 */
export function registerIcons(app) {
  for (const [name, component] of Object.entries(ICONS)) {
    app.component(name, component)
  }
}

export default ICONS