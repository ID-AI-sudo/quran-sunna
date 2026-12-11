import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

// последняя новость «Что нового» на момент сборки — чтобы приложение поняло, что на сайте уже есть версия новее
const newsLatest = JSON.parse(readFileSync(new URL('./public/updates.json', import.meta.url), 'utf8')).items[0]?.id ?? ''

// Главный код (App) грузится только после словаря языка — цепочкой, и на медленной сети это секунды чёрного экрана.
// Подсказываем браузеру скачать App и его части сразу, вместе с первым файлом (скачать ≠ выполнить: выполнится, как и раньше, после словаря)
const preloadApp = (): Plugin => ({
  name: 'preload-app',
  apply: 'build',
  transformIndexHtml(html, ctx) {
    const b = ctx.bundle
    if (!b) return html
    const app = Object.values(b).find((c) => c.type === 'chunk' && c.facadeModuleId?.split('\\').join('/').endsWith('/src/App.tsx'))
    if (!app || app.type !== 'chunk') return html
    const files = [app.fileName, ...app.imports]
    return { html, tags: files.map((f) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: '', href: './' + f }, injectTo: 'head' as const })) }
  },
})

// base './' — чтобы сайт работал из любой папки хостинга (GitHub Pages, Cloudflare Pages и т.п.)
export default defineConfig({
  base: './',
  plugins: [react(), preloadApp()],
  define: { __NEWS_LATEST__: JSON.stringify(newsLatest), __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  // адреса временного туннеля Cloudflare (для проверки в Telegram с компьютера)
  server: { allowedHosts: ['.trycloudflare.com'] },
  preview: { allowedHosts: ['.trycloudflare.com'] },
})
