/**
 * apps/web/astro.config.mjs
 * v4.1.0 · 2026-08-05
 * SSR standalone with local API/media proxy for WSL preview.
 */
import { defineConfig } from 'astro/config'
import node from '@astrojs/node'
export default defineConfig({
  site:process.env.SITE_URL??'https://blog.leolovi.cn',
  adapter:node({mode:'standalone'}),
  compressHTML:true,
  vite:{server:{proxy:{'/api':'http://127.0.0.1:8000','/media':'http://127.0.0.1:8000'}}}
})
