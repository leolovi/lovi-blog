/**
 * apps/web/src/lib/related.ts
 * v1.0.0 · 2026-08-05
 * Related-content ranking shared by article routes.
 * Scores tags first, then title/summary vocabulary and recency.
 * Dependencies: lib/api types only.
 */
import type { PostListItem } from './api'

const tokensOf = (value: string) => {
  const lower = value.toLowerCase()
  const words = lower.match(/[a-z0-9+#.-]{2,}/g) ?? []
  const chinese = lower.match(/[\u4e00-\u9fff]+/g) ?? []
  const pairs = chinese.flatMap((part) => [...part].slice(0, -1).map((char, index) => char + part[index + 1]))
  return new Set([...words, ...pairs])
}

export function rankRelated(current: PostListItem, candidates: PostListItem[], limit = 4) {
  const currentTokens = tokensOf(`${current.title} ${current.summary ?? ''}`)
  const currentTags = new Set(current.tags.map((tag) => tag.toLowerCase()))
  return candidates
    .filter((item) => item.id !== current.id)
    .map((item) => {
      const sharedTags = item.tags.filter((tag) => currentTags.has(tag.toLowerCase()))
      const sharedWords = [...tokensOf(`${item.title} ${item.summary ?? ''}`)].filter((word) => currentTokens.has(word))
      const ageDays = item.published_at ? Math.max(0, (Date.now() - new Date(item.published_at).valueOf()) / 86_400_000) : 9999
      const recency = Math.max(0, 4 - Math.floor(ageDays / 180))
      return {
        item,
        score: sharedTags.length * 10 + sharedWords.length * 2 + recency + (item.pinned ? 2 : 0),
        reason: sharedTags.slice(0, 2).join(' · ') || sharedWords.slice(0, 2).join(' · '),
      }
    })
    .filter(({ score }) => score > 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}

// Smoke: shared tags always outrank recency-only candidates.
