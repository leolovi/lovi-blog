/**
 * apps/admin/src/pages/GrowthPage.tsx —— 成长足迹管理
 * 职责: 时间线事件全量列表 + 新建/编辑抽屉 + 删除（/api/admin/growth CRUD）
 * 约定: event_date 为纯日期字符串；type 四选一与前台 /growth 筛选一致
 */
import { PlusOutlined } from '@ant-design/icons'
import {
  App,
  Button,
  DatePicker,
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
import dayjs, { type Dayjs } from 'dayjs'
import { useCallback, useEffect, useState } from 'react'
import type { Growth } from '../api'
import { growth } from '../api'
import VisibilitySwitch from '../components/VisibilitySwitch'

const TYPE_META: Record<Growth['type'], { label: string; color: string }> = {
  competition: { label: '竞赛', color: 'gold' },
  project: { label: '项目', color: 'blue' },
  study: { label: '学习', color: 'green' },
  life: { label: '生活', color: 'purple' },
}

type GrowthForm = Omit<Growth, 'id' | 'event_date'> & { event_date: Dayjs }

export default function GrowthPage() {
  const { message } = App.useApp()
  const [items, setItems] = useState<Growth[]>([])
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState<Growth | 'new' | null>(null)
  const [saving, setSaving] = useState(false)
  const [form] = Form.useForm<GrowthForm>()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setItems(await growth.list())
    } catch (err) {
      message.error(err instanceof Error ? err.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [message])

  useEffect(() => {
    void load()
  }, [load])

  const openEditor = (record: Growth | 'new') => {
    form.resetFields()
    if (record !== 'new') form.setFieldsValue({ ...record, event_date: dayjs(record.event_date) })
    setEditing(record)
  }

  const save = async () => {
    const values = await form.validateFields()
    const body: Omit<Growth, 'id'> = {
      ...values,
      event_date: values.event_date.format('YYYY-MM-DD'),
      description_md: values.description_md ?? null,
      related_post_id: values.related_post_id ?? null,
    }
    setSaving(true)
    try {
      if (editing === 'new') await growth.create(body)
      else if (editing !== null) await growth.update(editing.id, body)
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
      await growth.remove(id)
      message.success('已删除')
      void load()
    } catch (err) {
      message.error(err instanceof Error ? err.message : '删除失败')
    }
  }

  return (
    <>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>成长足迹</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openEditor('new')}>
          新建事件
        </Button>
      </Space>
      <Table<Growth>
        rowKey="id"
        loading={loading}
        dataSource={items}
        pagination={false}
        columns={[
          { title: '日期', dataIndex: 'event_date', width: 120 },
          { title: '公开', dataIndex: 'is_public', width: 70, render: (v: boolean, r) => <VisibilitySwitch resource="growth" id={r.id} value={v} onChanged={() => void load()} /> },
          {
            title: '类型',
            dataIndex: 'type',
            width: 90,
            render: (t: Growth['type']) => <Tag color={TYPE_META[t].color}>{TYPE_META[t].label}</Tag>,
          },
          { title: '标题', dataIndex: 'title', ellipsis: true },
          {
            title: '关联文章',
            dataIndex: 'related_post_id',
            width: 100,
            render: (v: number | null) => v ?? '—',
          },
          {
            title: '操作',
            width: 140,
            render: (_, record) => (
              <Space>
                <Button size="small" onClick={() => openEditor(record)}>
                  编辑
                </Button>
                <Popconfirm title="确认删除该事件？" onConfirm={() => void remove(record.id)}>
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
        title={editing === 'new' ? '新建事件' : `编辑：${editing !== null ? editing.title : ''}`}
        width={640}
        open={editing !== null}
        onClose={() => setEditing(null)}
        destroyOnClose
        extra={
          <Button type="primary" loading={saving} onClick={() => void save()}>
            保存
          </Button>
        }
      >
        <Form form={form} layout="vertical" initialValues={{ type: 'study' , is_public: true }}>
          <Space size="large" style={{ display: 'flex', alignItems: 'flex-start' }}>
            <Form.Item name="event_date" label="日期" rules={[{ required: true }]}>
              <DatePicker />
            </Form.Item>
            <Form.Item name="type" label="类型" rules={[{ required: true }]}>
              <Select
                style={{ width: 130 }}
                options={Object.entries(TYPE_META).map(([value, m]) => ({ value, label: m.label }))}
              />
            </Form.Item>
            <Form.Item name="related_post_id" label="关联文章 ID">
              <InputNumber min={1} placeholder="可空" />
            </Form.Item>
          </Space>
          <Form.Item name="is_public" label="公开" valuePropName="checked" tooltip="关闭后仅后台可见">
            <Switch />
          </Form.Item>
          <Form.Item name="title" label="标题" rules={[{ required: true }]}>
            <Input maxLength={300} />
          </Form.Item>
          <Form.Item name="description_md" label="详情（Markdown，节点展开时显示）">
            <Input.TextArea rows={6} />
          </Form.Item>
        </Form>
      </Drawer>
    </>
  )
}
