/**
 * ECharts 统一出口（按需引入）
 *
 * 之前 6 个页面各自写 `import * as echarts from 'echarts'`，
 * 这会把整个 ECharts 打包进来 —— 实测单个 chunk 就有 1MB，
 * 且 gzip 后仍有 343KB，GitHub Pages 上首屏加载明显偏慢。
 *
 * 这里改为显式注册项目真正用到的图表与组件，
 * 未用到的（如关系图、桑基图、地图）会被 tree-shaking 直接剔除。
 */
import * as echarts from 'echarts/core'
import {
  BarChart,
  LineChart,
  PieChart,
  ScatterChart,
  HeatmapChart,
  CustomChart
} from 'echarts/charts'
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  VisualMapComponent,
  CalendarComponent,
  MarkLineComponent,
  MarkPointComponent,
  DataZoomComponent,
  GraphicComponent
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { LabelLayout, UniversalTransition } from 'echarts/features'

echarts.use([
  // 图表类型
  BarChart,
  LineChart,
  PieChart,
  ScatterChart,
  HeatmapChart,
  CustomChart,
  // 交互与布局组件
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  VisualMapComponent,
  CalendarComponent,
  MarkLineComponent,
  MarkPointComponent,
  DataZoomComponent,
  GraphicComponent,
  // 渲染器与特性
  CanvasRenderer,
  LabelLayout,
  UniversalTransition
])

/**
 * 兼容层：整体引入写法里 echarts.graphic.LinearGradient 可直接用，
 * 但按需引入的 core 版不再挂在 echarts 上（在 zrender 里）。
 * 这里把它挂回去，页面代码就不用逐个改。
 */
// echarts/core 本身已导出 graphic（含 LinearGradient），
// 页面里 echarts.graphic.LinearGradient 的写法可以原样保留。
export default echarts
