/**
 * apps/admin/src/pages/ImportPage.tsx —— Markdown 批量导入
 * 职责: 拖拽多选 .md → POST /api/admin/import/md（multipart）→ 展示 created/skipped
 * 后端行为: frontmatter 取元数据，slug 冲突跳过不覆盖，默认导为草稿
 */
import { InboxOutlined } from '@ant-design/icons'
import { Alert, App, Button, Card, Radio, Space, Typography, Upload } from 'antd'
import type { UploadFile } from 'antd'
import { useState } from 'react'
import type { ImportResult } from '../api'
import { importMd } from '../api'

export default function ImportPage() {
  const { message } = App.useApp()
  const [fileList, setFileList] = useState<UploadFile[]>([])
  const [target, setTarget] = useState<'post' | 'note'>('post')
  const [result, setResult] = useState<ImportResult | null>(null)
  const [loading, setLoading] = useState(false)

  const submit = async () => {
    const files = fileList
      .map((f) => f.originFileObj)
      .filter((f): f is NonNullable<typeof f> => f !== undefined)
    if (files.length === 0) {
      message.warning('请先选择 .md 文件')
      return
    }
    setLoading(true)
    try {
      const res = await importMd(files, target)
      setResult(res)
      setFileList([])
      message.success(`导入完成：成功 ${res.created} 篇`)
    } catch (err) {
      message.error(err instanceof Error ? err.message : '导入失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card title="Markdown 批量导入" style={{ maxWidth: 720 }}>
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <Radio.Group value={target} onChange={(e) => setTarget(e.target.value as 'post' | 'note')}>
          <Radio.Button value="post">导入为文章</Radio.Button>
          <Radio.Button value="note">导入为花园笔记</Radio.Button>
        </Radio.Group>
        <Upload.Dragger
          multiple
          accept=".md,.markdown"
          fileList={fileList}
          beforeUpload={() => false}
          onChange={({ fileList: fl }) => setFileList(fl)}
        >
          <p className="ant-upload-drag-icon">
            <InboxOutlined />
          </p>
          <p className="ant-upload-text">点击或拖拽 .md 文件到此处（支持多选）</p>
          <p className="ant-upload-hint">
            frontmatter 支持 title/slug/date/tags/status/maturity；无 title 取文件名
          </p>
        </Upload.Dragger>
        <Button type="primary" loading={loading} disabled={fileList.length === 0} onClick={() => void submit()}>
          开始导入
        </Button>
        {result && (
          <Alert
            type={result.skipped.length > 0 ? 'warning' : 'success'}
            showIcon
            message={`成功导入 ${result.created} 篇，跳过 ${result.skipped.length} 个文件`}
            description={
              result.skipped.length > 0 ? (
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {result.skipped.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              ) : undefined
            }
          />
        )}
        <Typography.Text type="secondary">
          默认导入为草稿（frontmatter 标 status: published 才直接发布）；slug 重复的文件会被跳过。
        </Typography.Text>
      </Space>
    </Card>
  )
}
