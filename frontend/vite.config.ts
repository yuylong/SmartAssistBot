import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
  },
  css: {
    modules: {
      localsConvention: 'camelCase'
    }
  },
  // 开发模式下将 /api 请求代理到后端 Flask 服务（docker-compose 网络内主机名 backend）
  server: {
    proxy: {
      '/api': {
        target: 'http://backend:5000',
        changeOrigin: true,
      }
    }
  }
})
