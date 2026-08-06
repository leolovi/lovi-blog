/** apps/web/src/pages/rss.xml.js · v3.0.0 · production-safe RSS fallback */
export const prerender=false
import rss from '@astrojs/rss'
import { fetchPosts } from '../lib/api'
export async function GET(context){let items=[];try{items=(await fetchPosts({size:50})).items}catch{}return rss({title:'Leo Lovi',description:'技术博客与数字花园 · Engineering notes and digital garden',site:context.site??'https://blog.leolovi.cn',items:items.map(post=>({title:post.title,description:post.summary??'',pubDate:new Date(post.published_at??Date.now()),link:`/blog/${post.slug}/`}))})}
