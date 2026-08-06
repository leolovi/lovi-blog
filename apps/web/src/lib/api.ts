/** 仅在 Astro SSR 端调用；内网地址不进入浏览器 bundle。 */
declare const process: { env: { API_INTERNAL_URL?: string } }
const API_BASE = process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:8000'

export interface PageOut<T> { items: T[]; total: number; page: number; size: number }
export interface PostListItem { id: number; slug: string; title: string; summary: string | null; cover: string | null; status: string; pinned: boolean; published_at: string | null; tags: string[] }
export interface PostDetail extends PostListItem { md_content: string }
export interface NoteListItem extends PostListItem { maturity: string; watered_at: string | null }
export interface NoteDetail extends NoteListItem { md_content: string }
export interface ProjectOut { id: number; slug: string; title: string; summary: string | null; period: string | null; tech: string[]; repo_url: string | null; demo_url: string | null; highlights_md: string | null; sort_order: number }
export interface GrowthEvent { id: number; event_date: string; type: 'competition' | 'project' | 'study' | 'life'; title: string; description_md: string | null; related_post_id: number | null }
export interface TravelSpot { id: number; province_code: string; province_name: string; city_code: string | null; city_name: string | null; name: string; lng: number; lat: number; visit_date: string | null; category: string; summary_md: string | null; album_id: number | null; post_id: number | null }
export interface TravelOut { provinces: { code: string; name: string; spot_count: number }[]; spots: TravelSpot[] }
export interface Photo { id: number; album_id: number; file_orig: string; file_1200: string; file_400: string; width: number | null; height: number | null; exif: Record<string, string> | null; taken_at: string | null; sort_order: number }
export interface AlbumListItem { id: number; slug: string; title: string; description: string | null; cover_photo_id: number | null; created_at: string; cover: string | null; photo_count: number }
export interface AlbumDetail extends Omit<AlbumListItem, 'cover' | 'photo_count'> { photos: Photo[] }
export interface Profile { data: Record<string, unknown> }
export interface SearchItem { type: 'post' | 'note' | 'project'; slug: string; title: string; summary: string | null; tags: string[]; published_at: string | null; score: number }
export interface SearchOut { items: SearchItem[]; query: string }

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); this.name = 'ApiError' } }
async function apiGet<T>(path: string): Promise<T> { const res = await fetch(`${API_BASE}${path}`, { signal: AbortSignal.timeout(5000), headers: { accept: 'application/json' } }); if (!res.ok) throw new ApiError(res.status, `GET ${path} -> ${res.status}`); return res.json() as Promise<T> }
async function apiGetOrNull<T>(path: string): Promise<T | null> { try { return await apiGet<T>(path) } catch (err) { if (err instanceof ApiError && err.status === 404) return null; throw err } }
function qs(params: Record<string, string | number | undefined>): string { const s = new URLSearchParams(); for (const [k, v] of Object.entries(params)) if (v !== undefined) s.set(k, String(v)); return s.size ? `?${s}` : '' }

export const fetchPosts = (opts: { page?: number; size?: number; tag?: string } = {}) => apiGet<PageOut<PostListItem>>(`/api/posts${qs(opts)}`)
export const fetchPost = (slug: string) => apiGetOrNull<PostDetail>(`/api/posts/${encodeURIComponent(slug)}`)
export const fetchNotes = (opts: { page?: number; size?: number; tag?: string; maturity?: string } = {}) => apiGet<PageOut<NoteListItem>>(`/api/notes${qs(opts)}`)
export const fetchNote = (slug: string) => apiGetOrNull<NoteDetail>(`/api/notes/${encodeURIComponent(slug)}`)
export const fetchProjects = () => apiGet<ProjectOut[]>('/api/projects')
export const fetchGrowth = (type?: string) => apiGet<GrowthEvent[]>(`/api/growth${type ? `?type=${encodeURIComponent(type)}` : ''}`)
export const fetchTravel = () => apiGet<TravelOut>('/api/travel')
export const fetchAlbums = () => apiGet<AlbumListItem[]>('/api/albums')
export const fetchAlbum = (slug: string) => apiGetOrNull<AlbumDetail>(`/api/albums/${encodeURIComponent(slug)}`)
export const fetchProfile = () => apiGet<Profile>('/api/profile')
export const searchContent = (query: string, limit = 10) => apiGet<SearchOut>(`/api/search${qs({ q: query, limit })}`)
