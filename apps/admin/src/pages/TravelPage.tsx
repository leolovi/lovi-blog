/**
 * apps/admin/src/pages/TravelPage.tsx —— 旅行足迹管理
 * 职责: 足迹点全量列表 + 新建/编辑抽屉 + 删除（/api/admin/travel CRUD）
 * 约定: province_code/city_code 用 6 位 adcode；lng/lat 为十进制度（WGS84 即可，展示级精度）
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
  Space,
  Table,
  Tag,
  Switch,
} from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { useCallback, useEffect, useState } from 'react'
import type { Travel } from '../api'
import { travel } from '../api'
import VisibilitySwitch from '../components/VisibilitySwitch'

type TravelForm = Omit<Travel, 'id' | 'visit_date'> & { visit_date?: Dayjs | null }

export default function TravelPage() {
  const { message } = App.useApp()
  const [items, setItems] = useState<Travel[]>([])
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState<Travel | 'new' | null>(null)
  const [saving, setSaving] = useState(false)
  const [form] = Form.useForm<TravelForm>()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setItems(await travel.list())
    } catch (err) {
      message.error(err instanceof Error ? err.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [message])

  useEffect(() => {
    void load()
  }, [load])

  const openEditor = (record: Travel | 'new') => {
    form.resetFields()
    if (record !== 'new')
      form.setFieldsValue({ ...record, visit_date: record.visit_date ? dayjs(record.visit_date) : null })
    setEditing(record)
  }

  const save = async () => {
    const values = await form.validateFields()
    const body: Omit<Travel, 'id'> = {
      ...values,
      visit_date: values.visit_date ? values.visit_date.format('YYYY-MM-DD') : null,
      category: values.category?.trim() || 'trip',
      city_code: values.city_code || null,
      city_name: values.city_name || null,
      summary_md: values.summary_md ?? null,
      album_id: values.album_id ?? null,
      post_id: values.post_id ?? null,
    }
    setSaving(true)
    try {
      if (editing === 'new') await travel.create(body)
      else if (editing !== null) await travel.update(editing.id, body)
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
      await travel.remove(id)
      message.success('已删除')
      void load()
    } catch (err) {
      message.error(err instanceof Error ? err.message : '删除失败')
    }
  }

  return (
    <>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>旅行足迹</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openEditor('new')}>
          新建足迹点
        </Button>
      </Space>
      <Table<Travel>
        rowKey="id"
        loading={loading}
        dataSource={items}
        pagination={false}
        columns={[
          { title: '省份', dataIndex: 'province_name', width: 110 },
          { title: '公开', dataIndex: 'is_public', width: 70, render: (v: boolean, r) => <VisibilitySwitch resource="travel" id={r.id} value={v} onChanged={() => void load()} /> },
          { title: '城市', dataIndex: 'city_name', width: 110, render: (v: string | null) => v ?? '—' },
          { title: '地点', dataIndex: 'name', ellipsis: true },
          {
            title: '坐标',
            width: 170,
            render: (_, r) => `${r.lng.toFixed(4)}, ${r.lat.toFixed(4)}`,
          },
          { title: '日期', dataIndex: 'visit_date', width: 110, render: (v: string | null) => v ?? '—' },
          { title: '分类', dataIndex: 'category', width: 90, render: (v: string) => <Tag>{v}</Tag> },
          {
            title: '操作',
            width: 140,
            render: (_, record) => (
              <Space>
                <Button size="small" onClick={() => openEditor(record)}>
                  编辑
                </Button>
                <Popconfirm title="确认删除该足迹点？" onConfirm={() => void remove(record.id)}>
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
        title={editing === 'new' ? '新建足迹点' : `编辑：${editing !== null ? editing.name : ''}`}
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
        <Form form={form} layout="vertical" initialValues={{ category: 'trip' , is_public: true }}>
          <Form.Item name="is_public" label="公开" valuePropName="checked" tooltip="关闭后仅后台可见">
            <Switch />
          </Form.Item>
          <Space size="large" style={{ display: 'flex', alignItems: 'flex-start' }}>
            <Form.Item
              name="province_code"
              label="省 adcode"
              rules={[{ required: true }, { pattern: /^\d{6}$/, message: '6 位数字，如 330000' }]}
            >
              <Input placeholder="330000" maxLength={6} style={{ width: 120 }} />
            </Form.Item>
            <Form.Item name="province_name" label="省份名" rules={[{ required: true }]}>
              <Input placeholder="浙江省" maxLength={50} style={{ width: 140 }} />
            </Form.Item>
            <Form.Item name="city_code" label="市 adcode" rules={[{ pattern: /^\d{6}$/, message: '6 位数字' }]}>
              <Input placeholder="330100，可空" maxLength={6} style={{ width: 130 }} />
            </Form.Item>
            <Form.Item name="city_name" label="城市名">
              <Input placeholder="杭州市，可空" maxLength={50} style={{ width: 140 }} />
            </Form.Item>
          </Space>
          <Space size="large" style={{ display: 'flex', alignItems: 'flex-start' }}>
            <Form.Item name="name" label="地点名称" rules={[{ required: true }]} style={{ flex: 1, minWidth: 240 }}>
              <Input maxLength={200} placeholder="西湖 · 断桥" />
            </Form.Item>
            <Form.Item name="lng" label="经度" rules={[{ required: true }]}>
              <InputNumber min={-180} max={180} step={0.0001} style={{ width: 140 }} placeholder="120.1552" />
            </Form.Item>
            <Form.Item name="lat" label="纬度" rules={[{ required: true }]}>
              <InputNumber min={-90} max={90} step={0.0001} style={{ width: 130 }} placeholder="30.2741" />
            </Form.Item>
            <Form.Item name="visit_date" label="到访日期">
              <DatePicker />
            </Form.Item>
          </Space>
          <Space size="large" style={{ display: 'flex', alignItems: 'flex-start' }}>
            <Form.Item name="category" label="分类" style={{ width: 140 }}>
              <Input placeholder="trip" maxLength={50} />
            </Form.Item>
            <Form.Item name="album_id" label="关联相册 ID">
              <InputNumber min={1} placeholder="可空" />
            </Form.Item>
            <Form.Item name="post_id" label="关联文章 ID">
              <InputNumber min={1} placeholder="可空" />
            </Form.Item>
          </Space>
          <Form.Item name="summary_md" label="摘要（Markdown，地图点位气泡用）">
            <Input.TextArea rows={4} />
          </Form.Item>
        </Form>
      </Drawer>
    </>
  )
}
