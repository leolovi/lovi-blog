/**
 * apps/admin/src/pages/ProjectsPage.tsx —— 作品管理
 * 职责: 作品全量列表 + 新建/编辑抽屉 + 删除（/api/admin/projects CRUD）
 * 约定: 列表由后端按 sort_order 升序返回；tech 徽章用 tags 自由输入
 */
import { PlusOutlined } from '@ant-design/icons'
import {
  App,
  Button,
  Drawer,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Switch,
} from 'antd'
import { useCallback, useEffect, useState } from 'react'
import type { Project } from '../api'
import { projects } from '../api'
import VisibilitySwitch from '../components/VisibilitySwitch'

type ProjectBody = Omit<Project, 'id'>

export default function ProjectsPage() {
  const { message } = App.useApp()
  const [items, setItems] = useState<Project[]>([])
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState<Project | 'new' | null>(null)
  const [saving, setSaving] = useState(false)
  const [form] = Form.useForm<ProjectBody>()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setItems(await projects.list())
    } catch (err) {
      message.error(err instanceof Error ? err.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [message])

  useEffect(() => {
    void load()
  }, [load])

  const openEditor = (record: Project | 'new') => {
    form.resetFields()
    if (record !== 'new') form.setFieldsValue(record)
    setEditing(record)
  }

  const save = async () => {
    const values = await form.validateFields()
    const body: ProjectBody = { ...values, tech: values.tech ?? [], sort_order: values.sort_order ?? 0 }
    setSaving(true)
    try {
      if (editing === 'new') await projects.create(body)
      else if (editing !== null) await projects.update(editing.id, body)
      message.success('已保存')
      setEditing(null)
      void load()
    } catch (err) {
      message.error(err instanceof Error ? err.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (id: number) => {
    try {
      await projects.remove(id)
      message.success('已删除')
      void load()
    } catch (err) {
      message.error(err instanceof Error ? err.message : '删除失败')
    }
  }

  return (
    <>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>作品</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openEditor('new')}>
          新建作品
        </Button>
      </Space>
      <Table<Project>
        rowKey="id"
        loading={loading}
        dataSource={items}
        pagination={false}
        columns={[
          { title: '排序', dataIndex: 'sort_order', width: 70 },
          { title: '标题', dataIndex: 'title', ellipsis: true },
          { title: '公开', dataIndex: 'is_public', width: 70, render: (v: boolean, r) => <VisibilitySwitch resource="projects" id={r.id} value={v} onChanged={() => void load()} /> },
          { title: 'slug', dataIndex: 'slug', width: 160, ellipsis: true },
          { title: '时期', dataIndex: 'period', width: 140, render: (v: string | null) => v ?? '—' },
          {
            title: '技术栈',
            dataIndex: 'tech',
            render: (tech: string[]) => tech.map((t) => <Tag key={t}>{t}</Tag>),
          },
          {
            title: '链接',
            width: 110,
            render: (_, r) => (
              <Space size={4}>
                {r.repo_url && (
                  <a href={r.repo_url} target="_blank" rel="noreferrer">
                    仓库
                  </a>
                )}
                {r.demo_url && (
                  <a href={r.demo_url} target="_blank" rel="noreferrer">
                    演示
                  </a>
                )}
              </Space>
            ),
          },
          {
            title: '操作',
            width: 140,
            render: (_, record) => (
              <Space>
                <Button size="small" onClick={() => openEditor(record)}>
                  编辑
                </Button>
                <Popconfirm title="确认删除该作品？" onConfirm={() => void remove(record.id)}>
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
        title={editing === 'new' ? '新建作品' : `编辑：${editing !== null ? editing.title : ''}`}
        width={720}
        open={editing !== null}
        onClose={() => setEditing(null)}
        destroyOnClose
        extra={
          <Button type="primary" loading={saving} onClick={() => void save()}>
            保存
          </Button>
        }
      >
        <Form form={form} layout="vertical" initialValues={{ tech: [], sort_order: 0 , is_public: true }}>
          <Space size="large" style={{ display: 'flex', alignItems: 'flex-start' }}>
            <Form.Item name="title" label="标题" rules={[{ required: true }]} style={{ flex: 1, minWidth: 260 }}>
              <Input maxLength={200} />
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
            <Form.Item name="sort_order" label="排序（小在前）">
              <InputNumber min={0} />
            </Form.Item>
          </Space>
          <Form.Item name="is_public" label="公开" valuePropName="checked" tooltip="关闭后仅后台可见">
            <Switch />
          </Form.Item>
          <Form.Item name="summary" label="摘要">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Space size="large" style={{ display: 'flex', alignItems: 'flex-start' }}>
            <Form.Item name="period" label="时期" style={{ minWidth: 180 }}>
              <Input placeholder="2025.03 – 2025.06" />
            </Form.Item>
            <Form.Item name="repo_url" label="仓库 URL" style={{ minWidth: 220 }}>
              <Input placeholder="https://github.com/…" />
            </Form.Item>
            <Form.Item name="demo_url" label="演示 URL" style={{ minWidth: 220 }}>
              <Input placeholder="https://…" />
            </Form.Item>
          </Space>
          <Form.Item name="tech" label="技术栈">
            <Select mode="tags" placeholder="输入后回车添加" open={false} suffixIcon={null} />
          </Form.Item>
          <Form.Item name="highlights_md" label="亮点（Markdown）">
            <Input.TextArea rows={6} placeholder="每行一个亮点，Markdown 列表" />
          </Form.Item>
        </Form>
      </Drawer>
    </>
  )
}
