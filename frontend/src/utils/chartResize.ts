/**
 * T13 · 图表容器自适应：使用浏览器原生 ResizeObserver，
 * 侧栏折叠 / el-drawer 进出不会让 ECharts 停在旧尺寸。无新增依赖。
 */
type ResizableChart = { resize?: () => void } | null | undefined

export function bindChartResize(
  charts: () => ResizableChart[],
  containers: () => Array<HTMLElement | null>,
): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {}
  const observer = new ResizeObserver(() => {
    charts().forEach((chart) => chart?.resize?.())
  })
  containers().forEach((el) => {
    if (el) observer.observe(el)
  })
  return () => observer.disconnect()
}
