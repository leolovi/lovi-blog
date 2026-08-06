/**
 * 运行时 Markdown 渲染管线（SSR 端专用）。
 * 接替 V1 构建期的 expressive-code / remark-math 配置：
 * 主题同为 github-light / github-dark，视觉与 V1 一致。
 * 单例复用：shiki 高亮器初始化成本高，进程内只建一次。
 */
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeKatex from 'rehype-katex';
import rehypeSlug from 'rehype-slug';
import rehypeShiki from '@shikijs/rehype';
import rehypeStringify from 'rehype-stringify';

let processor: ReturnType<typeof buildProcessor> | null = null;

function buildProcessor() {
  return unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeKatex)
    .use(rehypeSlug)
    .use(rehypeShiki, {
      themes: { light: 'github-light', dark: 'github-dark' },
      defaultColor: false
    })
    .use(rehypeStringify);
}

/** DB 内 Markdown 转 HTML；信任边界 = 仅渲染自己后台发布的内容 */
export async function renderMarkdown(md: string): Promise<string> {
  processor ??= buildProcessor();
  const file = await processor.process(md);
  return String(file);
}

/** 中文阅读时长：正文字数/400 + 代码行/40，至少 1 分钟 */
export function readingMinutesOf(md: string): number {
  const code = (md.match(/```[\s\S]*?```/g) ?? []).join('\n');
  const codeLines = code ? code.split('\n').length : 0;
  const chars = md.replace(/```[\s\S]*?```/g, '').replace(/\s/g, '').length;
  return Math.max(1, Math.ceil(chars / 400 + codeLines / 40));
}
