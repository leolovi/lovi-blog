/**
 * apps/admin/src/MarkdownEditor.tsx —— Vditor 封装
 * 职责: IR 模式 Markdown 编辑器；粘贴/选图直传 POST /api/admin/media
 * 约定: 非受控 —— value 仅作初始值，父组件用 key 重建实例、onChange 收内容
 */
import { useEffect, useRef } from 'react'
import Vditor from 'vditor'
import 'vditor/dist/index.css'
import { getToken } from './api'

type Props = {
  value: string
  onChange: (md: string) => void
  height?: number
}

export default function MarkdownEditor({ value, onChange, height = 480 }: Props) {
  const holder = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const vditor = new Vditor(holder.current!, {
      mode: 'ir',
      height,
      value,
      cache: { enable: false },
      placeholder: '正文 Markdown……',
      preview: { math: { engine: 'KaTeX' } },
      counter: { enable: true, type: 'text' },
      upload: {
        url: '/api/admin/media',
        fieldName: 'file',
        max: 15 * 1024 * 1024,
        multiple: false,
        headers: { Authorization: `Bearer ${getToken() ?? ''}` },
        // 后端返回 { url }，转成 Vditor 约定的 succMap 结构
        format: (files, responseText) => {
          const { url } = JSON.parse(responseText) as { url: string }
          const name = files[0]?.name ?? 'image'
          return JSON.stringify({ code: 0, msg: '', data: { errFiles: [], succMap: { [name]: url } } })
        },
      },
      input: onChange,
    })
    return () => {
      try {
        vditor.destroy()
      } catch {
        /* React StrictMode 双挂载：实例未初始化完成时忽略 */
      }
    }
    // 仅挂载时初始化；重建实例由父组件换 key 触发
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div ref={holder} />
}
