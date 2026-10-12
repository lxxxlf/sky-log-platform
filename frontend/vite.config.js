import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [vue()],
  base: './',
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
    // 本地开发代理：把 /api 转发到 Spring Boot，规避浏览器跨域
    proxy: {
      '/api': {
        target: process.env.VITE_PROXY_TARGET || 'http://127.0.0.1:8081',
        changeOrigin: true
      },
      '/uploads': {
        target: process.env.VITE_PROXY_TARGET || 'http://127.0.0.1:8081',
        changeOrigin: true
      }
    }
  }
})
