/**
 * apps/admin/src/pages/NotesPage.tsx —— 花园笔记管理
 * 职责: 分页列表 + 新建/编辑抽屉 + 删除 + 一键「浇水」（watered_at=now）
 * 约定: 前台 garden 页的「最后浇水」取 watered_at ?? published_at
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
import type { NoteDetail, NoteUpsert } from '../api'
import { createNote, deleteNote, listNotes, updateNote } from '../api'
import MarkdownEditor from '../MarkdownEditor'
import VisibilitySwitch from '../components/VisibilitySwitch'

const PAGE_SIZE = 10

const MATURITY = [
  { value: 'seedling', label: '🌱 Seedling' },
  { value: 'growing', label: '🌿 Growing' },
  { value: 'mature', label: '🌳 Mature' },
]

const maturityLabel = (v: string) => MATURITY.find((m) => m.value === v)?.label ?? v

export default function NotesPage() {
  const { message } = App.useApp()
  const [items, setItems] = useState<NoteDetail[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState<NoteDetail | 'new' | null>(null)
  const [saving, setSaving] = useState(false)
  const [form] = Form.useForm<NoteUpsert>()
  const mdRef = useRef('')

  const load = useCallback(
    async (p: number) => {
      setLoading(true)
      try {
        const data = await listNotes(p, PAGE_SIZE)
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

  const openEditor = (record: NoteDetail | 'new') => {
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
    const body: NoteUpsert = { ...values, md_content: mdRef.current, tags: values.tags ?? [] }
    setSaving(true)
    try {
      if (editing === 'new') await createNote(body)
      else if (editing) await updateNote(editing.id, body)
      message.success('已保存')
      setEditing(null)
      void load(page)
    } catch (err) {
      message.error(err instanceof Error ? err.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const water = async (record: NoteDetail) => {
    const { id, ...rest } = record
    try {
      await updateNote(id, { ...rest, watered_at: new Date().toISOString() })
      message.success('已浇水 🌿')
      void load(page)
    } catch (err) {
      message.error(err instanceof Error ? err.message : '浇水失败')
    }
  }

  const remove = async (id: number) => {
    try {
      await deleteNote(id)
      message.success('已删除')
      void load(items.length === 1 && page > 1 ? page - 1 : page)
    } catch (err) {
      message.error(err instanceof Error ? err.message : '删除失败')
    }
  }

  return (
    <>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>花园笔记</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openEditor('new')}>
          新建笔记
        </Button>
      </Space>
      <Table<NoteDetail>
        rowKey="id"
        loading={loading}
        dataSource={items}
        pagination={{ current: page, pageSize: PAGE_SIZE, total, onChange: (p) => void load(p) }}
        columns={[
          { title: '标题', dataIndex: 'title', ellipsis: true },
          { title: 'slug', dataIndex: 'slug', width: 160, ellipsis: true },
          { title: '公开', dataIndex: 'is_public', width: 70, render: (v: boolean, r) => <VisibilitySwitch resource="notes" id={r.id} value={v} onChanged={() => void load(page)} /> },
          {
            title: '成熟度',
            dataIndex: 'maturity',
            width: 130,
            render: (v: string) => <Tag>{maturityLabel(v)}</Tag>,
          },
          {
            title: '状态',
            dataIndex: 'status',
            width: 90,
            render: (s: string) =>
              s === 'published' ? <Tag color="green">已发布</Tag> : <Tag>草稿</Tag>,
          },
          {
            title: '最后浇水',
            dataIndex: 'watered_at',
            width: 120,
            render: (v: string | null, record) => {
              const t = v ?? record.published_at
              return t ? new Date(t).toLocaleDateString('zh-CN') : '—'
            },
          },
          {
            title: '操作',
            width: 190,
            render: (_, record) => (
              <Space>
                <Button size="small" onClick={() => void water(record)}>
                  浇水
                </Button>
                <Button size="small" onClick={() => openEditor(record)}>
                  编辑
                </Button>
                <Popconfirm title="确认删除该笔记？" onConfirm={() => void remove(record.id)}>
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
        title={editing === 'new' ? '新建笔记' : `编辑：${editing !== null ? editing.title : ''}`}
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
        <Form
          form={form}
          layout="vertical"
          initialValues={{ status: 'draft', pinned: false, is_public: true, maturity: 'seedling', tags: [] }}
        >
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
            <Form.Item name="maturity" label="成熟度">
              <Select style={{ width: 160 }} options={MATURITY} />
            </Form.Item>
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
          </Space>
          <Form.Item name="tags" label="标签">
            <Select mode="tags" placeholder="输入后回车添加" open={false} suffixIcon={null} />
          </Form.Item>
          <Form.Item name="cover" hidden>
            <Input />
          </Form.Item>
          <Form.Item name="published_at" hidden>
            <Input />
          </Form.Item>
          <Form.Item name="watered_at" hidden>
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
