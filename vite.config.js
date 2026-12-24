import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import gearPages from './scripts/gear-pages.mjs'

// base 設為相對路徑 './'，搭配 HashRouter，
// 不論部署到 GitHub Pages 的哪個 repo 子路徑都不會跑版。
export default defineConfig({
  plugins: [react(), gearPages()],
  base: './',
  // 資料檔網址帶上版本，網站更新後才不會拿到瀏覽器暫存的舊格式。
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)) },
})
