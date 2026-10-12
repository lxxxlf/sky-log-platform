/**
 * ECharts 统一出口（按需引入）
 *
 * 之前 6 个页面各自写 `import * as echarts from 'echarts'`，
 * 这会把整个 ECharts 打包进来 —— 实测单个 chunk 就有 1MB，
 * 且 gzip 后仍有 343KB，GitHub Pages 上首屏加载明显偏慢。
 *
 * 这里改为显式注册项目真正用到的图表与组件，
 * 未用到的（如关系图、桑基图、地图）会被 tree-shaking 直接剔除。
 *
 * 注意：echarts/core 本身已导出 graphic（含 LinearGradient），
 * 页面里既有的 echarts.graphic.LinearGradient 写法可原样保留。
 */
import * as echarts from 'echarts/core'
import {
  BarChart,
  LineChart,
  PieChart,
  ScatterChart,
  HeatmapChart
} from 'echarts/charts'
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  VisualMapComponent,
  MarkLineComponent,
  DataZoomComponent,
  GraphicComponent
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([
  // ---- 图表类型：与 src/views 下的实际用法一一对应 ----
  BarChart, // analysis/index 月度柱状对比
  LineChart, // dashboard 趋势折线、profile 曲线
  PieChart, // weather 天气占比、dashboard 分布
  ScatterChart, // scatter 云量-出片指数散点
  HeatmapChart, // heatmap 打卡热力图
  // ---- 交互与布局组件（同样按实际引用列出）----
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  VisualMapComponent, // heatmap 色阶图例
  MarkLineComponent, // scatter 均值参考线
  DataZoomComponent, // analysis 缩放
  GraphicComponent, // analysis / profile 渐变背景
  CanvasRenderer
])

export default echarts
