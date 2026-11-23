import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig(({ mode }) => {
  // 必须用 loadEnv 读取 .env / .env.local。
  // Vite 只把这些文件注入到 import.meta.env，不会写进 process.env，
  // 所以直接用 process.env.VITE_PROXY_TARGET 永远是 undefined，
  // 改了 .env.local 里的端口也不生效，会静默退回默认值。
  const env = loadEnv(mode, process.cwd(), '')
  const proxyTarget = env.VITE_PROXY_TARGET || 'http://127.0.0.1:8080'

  return {
    plugins: [vue()],
    base: './',
    // 依赖预构建缓存放在 node_modules 内（根级选项，不是 server 下的）。
    // Vite 在预构建提交阶段会清理旧缓存，若缓存目录解析到项目根下，
    // 可能连带扫到其他产物目录，既拖慢启动也有误删风险。
    cacheDir: 'node_modules/.vite',
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    },
    build: {
      // 抬高阈值告警线：已通过 manualChunks 主动分包，
      // 剩下的单个大 chunk 是 echarts 整体，属于预期内
      chunkSizeWarningLimit: 800,
      rollupOptions: {
        output: {
          // 三大重型依赖各自独立成 chunk，利用浏览器并行下载与长期缓存。
          // 不拆的话 echarts + element-plus 会打进同一个 1MB+ 的包里，
          // 每次业务代码改动都会让这个包失效，用户被迫重新下载全部。
          manualChunks: {
            vue: ['vue', 'vue-router', 'pinia'],
            echarts: ['echarts'],
            element: ['element-plus', '@element-plus/icons-vue']
          }
        }
      }
    },
    server: {
      port: 5173,
      open: false,
      // 本地开发代理：
      // BFF 新增的 4 个精确路径走 8787（Node 服务，持有第三方 Key），
      // 其余 /api 继续走原 Spring Boot，保证现有 18 个页面零改动。
      // 注意：精确路径必须写在通配 '/api' 之前，否则会被通配抢先匹配。
      proxy: {
        '/api/health': {
          target: 'http://127.0.0.1:8787',
          changeOrigin: true
        },
        '/api/config/public': {
          target: 'http://127.0.0.1:8787',
          changeOrigin: true
        },
        '/api/ai/sunset-forecast': {
          target: 'http://127.0.0.1:8787',
          changeOrigin: true
        },
        // 智能助手问答与图片描述：Key 只在 BFF，必须走 8787 而非通配的 Spring
        '/api/ai/chat': {
          target: 'http://127.0.0.1:8787',
          changeOrigin: true
        },
        '/api/ai/caption': {
          target: 'http://127.0.0.1:8787',
          changeOrigin: true
        },
        '/api/map/geocode': {
          target: 'http://127.0.0.1:8787',
          changeOrigin: true
        },
        '/api': {
          target: proxyTarget,
          changeOrigin: true
        },
        '/uploads': {
          target: proxyTarget,
          changeOrigin: true
        }
      }
    }
  }
})
