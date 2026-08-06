/**
 * apps/admin/vite.config.ts —— 后台 SPA 构建配置
 * base=/admin/ 与 Nginx 挂载路径一致；dev 时 /api 与 /media 代理到本机 FastAPI
 */
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: '/admin/',
  plugins: [react()],
  server: {
    port: 5174,
    proxy: {
      '/api': 'http://127.0.0.1:8000',
      '/media': 'http://127.0.0.1:8000',
    },
  },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1200,
  },
})
