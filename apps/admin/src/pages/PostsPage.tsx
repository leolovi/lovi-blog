/**
 * apps/admin/src/pages/PostsPage.tsx —— 文章管理
 * 职责: 服务端分页列表 + 新建/编辑抽屉（Vditor 正文）+ 删除
 * 约定: published_at 走隐藏字段透传，首次发布由后端 _touch_published 自动落时间
 */
import { PlusOutlined } from '@ant-design/icons'
import {
  App,
  Button,
  Drawer,
  Form,
  Input,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
} from 'antd'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { PostDetail, PostUpsert } from '../api'
import { createPost, deletePost, listPosts, updatePost } from '../api'
import MarkdownEditor from '../MarkdownEditor'
import VisibilitySwitch from '../components/VisibilitySwitch'

const PAGE_SIZE = 10

export default function PostsPage() {
  const { message } = App.useApp()
  const [items, setItems] = useState<PostDetail[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState<PostDetail | 'new' | null>(null)
  const [saving, setSaving] = useState(false)
  const [form] = Form.useForm<PostUpsert>()
  const mdRef = useRef('')

  const load = useCallback(
    async (p: number) => {
      setLoading(true)
      try {
        const data = await listPosts(p, PAGE_SIZE)
        setItems(data.items)
        setTotal(data.total)
        setPage(p)
      } catch (err) {
        message.error(err instanceof Error ? err.message : '加载失败')
      } finally {
        setLoading(false)
      }
    },
    [message],
  )

  useEffect(() => {
    void load(1)
  }, [load])

  const openEditor = (record: PostDetail | 'new') => {
    form.resetFields()
    if (record === 'new') {
      mdRef.current = ''
    } else {
      form.setFieldsValue(record)
      mdRef.current = record.md_content
    }
    setEditing(record)
  }

  const save = async () => {
    const values = await form.validateFields()
    const body: PostUpsert = { ...values, md_content: mdRef.current, tags: values.tags ?? [] }
    setSaving(true)
    try {
      if (editing === 'new') await createPost(body)
      else if (editing) await updatePost(editing.id, body)
      message.success('已保存')
      setEditing(null)
      void load(page)
    } catch (err) {
      message.error(err instanceof Error ? err.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (id: number) => {
    try {
      await deletePost(id)
      message.success('已删除')
      void load(items.length === 1 && page > 1 ? page - 1 : page)
    } catch (err) {
      message.error(err instanceof Error ? err.message : '删除失败')
    }
  }

  return (
    <>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>文章</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openEditor('new')}>
          新建文章
        </Button>
      </Space>
      <Table<PostDetail>
        rowKey="id"
        loading={loading}
        dataSource={items}
        pagination={{ current: page, pageSize: PAGE_SIZE, total, onChange: (p) => void load(p) }}
        columns={[
          { title: '标题', dataIndex: 'title', ellipsis: true },
          { title: 'slug', dataIndex: 'slug', width: 180, ellipsis: true },
          { title: '公开', dataIndex: 'is_public', width: 70, render: (v: boolean, r) => <VisibilitySwitch resource="posts" id={r.id} value={v} onChanged={() => void load(page)} /> },
          {
            title: '状态',
            dataIndex: 'status',
            width: 90,
            render: (s: string) =>
              s === 'published' ? <Tag color="green">已发布</Tag> : <Tag>草稿</Tag>,
          },
          { title: '置顶', dataIndex: 'pinned', width: 70, render: (v: boolean) => (v ? '📌' : '') },
          {
            title: '标签',
            dataIndex: 'tags',
            render: (tags: string[]) => tags.map((t) => <Tag key={t}>{t}</Tag>),
          },
          {
            title: '发布时间',
            dataIndex: 'published_at',
            width: 120,
            render: (v: string | null) => (v ? new Date(v).toLocaleDateString('zh-CN') : '—'),
          },
          {
            title: '操作',
            width: 140,
            render: (_, record) => (
              <Space>
                <Button size="small" onClick={() => openEditor(record)}>
                  编辑
                </Button>
                <Popconfirm title="确认删除该文章？" onConfirm={() => void remove(record.id)}>
                  <Button size="small" danger>
                    删除
                  </Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />
      <Drawer
        title={editing === 'new' ? '新建文章' : `编辑：${editing !== null ? editing.title : ''}`}
        width={920}
        open={editing !== null}
        onClose={() => setEditing(null)}
        destroyOnClose
        extra={
          <Button type="primary" loading={saving} onClick={() => void save()}>
            保存
          </Button>
        }
      >
        <Form form={form} layout="vertical" initialValues={{ status: 'draft', pinned: false, is_public: true, tags: [] }}>
          <Space size="large" style={{ display: 'flex', alignItems: 'flex-start' }}>
            <Form.Item name="title" label="标题" rules={[{ required: true }]} style={{ flex: 1, minWidth: 320 }}>
              <Input maxLength={300} />
            </Form.Item>
            <Form.Item
              name="slug"
              label="slug"
              rules={[
                { required: true },
                { pattern: /^[a-z0-9-]+$/, message: '仅小写字母/数字/连字符' },
              ]}
            >
              <Input maxLength={200} />
            </Form.Item>
          </Space>
          <Form.Item name="summary" label="摘要">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Space size="large" style={{ display: 'flex', alignItems: 'flex-start' }}>
            <Form.Item name="status" label="状态">
              <Select
                style={{ width: 140 }}
                options={[
                  { value: 'draft', label: '草稿' },
                  { value: 'published', label: '发布' },
                ]}
              />
            </Form.Item>
            <Form.Item name="pinned" label="置顶" valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="is_public" label="公开" valuePropName="checked" tooltip="关闭后仅后台可见，不改变发布时间">
              <Switch />
            </Form.Item>
            <Form.Item name="cover" label="封面 URL" style={{ minWidth: 280 }}>
              <Input placeholder="/media/editor/…" />
            </Form.Item>
          </Space>
          <Form.Item name="tags" label="标签">
            <Select mode="tags" placeholder="输入后回车添加" open={false} suffixIcon={null} />
          </Form.Item>
          <Form.Item name="published_at" hidden>
            <Input />
          </Form.Item>
          <Form.Item label="正文（Markdown）" required>
            {editing !== null && (
              <MarkdownEditor
                key={editing === 'new' ? 'new' : editing.id}
                value={mdRef.current}
                onChange={(md) => {
                  mdRef.current = md
                }}
              />
            )}
          </Form.Item>
        </Form>
      </Drawer>
    </>
  )
}
