/**
 * apps/web/src/middleware.ts
 * v4.1.0 · 2026-08-05
 * Chinese is the only active locale; legacy /en links redirect to canonical URLs.
 */
import { defineMiddleware } from 'astro:middleware'

export const onRequest = defineMiddleware((context, next) => {
  context.locals.locale = 'zh'
  const pathname = context.url.pathname
  if (pathname === '/en' || pathname.startsWith('/en/')) {
    const target = new URL(context.url)
    target.pathname = pathname.slice(3) || '/'
    return context.redirect(target.toString(), 308)
  }
  return next()
})
