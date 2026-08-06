/**
 * apps/web/src/i18n/index.ts
 * v4.1.0 · 2026-08-05
 * Chinese-only routing compatibility helpers.
 */
export type Locale = 'zh' | 'en'

export const localeOf = (_locale?: unknown): Locale => 'zh'

export function basePath(pathname: string): string {
  const clean = pathname.replace(/^\/en(?=\/|$)/, '') || '/'
  return clean.startsWith('/') ? clean : `/${clean}`
}

export function localePath(pathname: string, _locale?: Locale): string {
  return basePath(pathname)
}

const zh = {
  theme: '切换明暗主题', menu: '打开菜单', close: '关闭菜单',
  search: '搜索', searchPlaceholder: '搜索文章、笔记或项目…', searchUnavailable: '搜索暂时不可用。',
  noResults: '没有找到相关内容。', loading: '正在搜索…', loadMore: '加载更多',
  navigation: '主导航', home: '首页', blog: '文章', garden: '花园', projects: '项目', travel: '旅行', photos: '相册', growth: '成长', about: '关于',
  footer: '记录问题，构建作品，也公开学习的过程。', changelog: '更新日志', annual: '年度总结',
  skip: '跳到正文'
} as const

// Keep a compatible shape while every request is resolved to Chinese.
export const common = { zh, en: zh } as const
