/**
 * apps/admin/src/pages/AlbumsPage.tsx —— 相册与照片管理
 * 职责: 相册 CRUD + 抽屉内照片上传/封面/排序/删除
 * 约定: 上传串行排队（≤15MB/张，后端出三档 webp）；重排一次性 PUT 全量 photo_ids
 */
import { PlusOutlined, UploadOutlined } from '@ant-design/icons'
import {
  App,
  Button,
  Drawer,
  Form,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tag,
  Switch,
  Upload,
} from 'antd'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Album, Photo } from '../api'
import { albums, deletePhoto, getAlbum, reorderPhotos, uploadPhoto } from '../api'
import VisibilitySwitch from '../components/VisibilitySwitch'

type AlbumRow = Omit<Album, 'photos'> & { cover?: string | null; photo_count?: number }
type AlbumBody = { slug: string; title: string; description?: string | null; cover_photo_id?: number | null; is_public: boolean }

export default function AlbumsPage() {
  const { message } = App.useApp()
  const [rows, setRows] = useState<AlbumRow[]>([])
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState<AlbumRow | 'new' | null>(null)
  const [saving, setSaving] = useState(false)
  const [detail, setDetail] = useState<Album | null>(null)
  const [form] = Form.useForm<AlbumBody>()
  const queueRef = useRef<Promise<unknown>>(Promise.resolve())

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setRows((await albums.list()) as unknown as AlbumRow[])
    } catch (err) {
      message.error(err instanceof Error ? err.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [message])

  useEffect(() => {
    void load()
  }, [load])

  const reloadDetail = useCallback(
    async (id: number) => {
      try {
        setDetail(await getAlbum(id))
      } catch (err) {
        message.error(err instanceof Error ? err.message : '相册加载失败')
      }
    },
    [message],
  )

  const openMeta = (record: AlbumRow | 'new') => {
    form.resetFields()
    if (record !== 'new') form.setFieldsValue(record)
    setEditing(record)
  }

  const saveMeta = async () => {
    const values = await form.validateFields()
    const body: AlbumBody = {
      ...values,
      description: values.description ?? null,
      cover_photo_id: editing !== 'new' && editing !== null ? (editing.cover_photo_id ?? null) : null,
    }
    setSaving(true)
    try {
      if (editing === 'new') await albums.create(body)
      else if (editing !== null) await albums.update(editing.id, body)
      message.success('已保存')
      setEditing(null)
      void load()
    } catch (err) {
      message.error(err instanceof Error ? err.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const removeAlbum = async (id: number) => {
    try {
      await albums.remove(id)
      message.success('已删除')
      void load()
    } catch (err) {
      message.error(err instanceof Error ? err.message : '删除失败')
    }
  }

  const setCover = async (album: Album, photoId: number) => {
    try {
      await albums.update(album.id, {
        slug: album.slug,
        title: album.title,
        description: album.description ?? null,
        cover_photo_id: photoId,
        is_public: album.is_public,
      })
      message.success('封面已更新')
      void reloadDetail(album.id)
    } catch (err) {
      message.error(err instanceof Error ? err.message : '封面设置失败')
    }
  }

  const movePhoto = async (album: Album, index: number, dir: -1 | 1) => {
    const ids = album.photos.map((p) => p.id)
    const j = index + dir
    if (j < 0 || j >= ids.length) return
    ;[ids[index], ids[j]] = [ids[j], ids[index]]
    try {
      await reorderPhotos(album.id, ids)
      void reloadDetail(album.id)
    } catch (err) {
      message.error(err instanceof Error ? err.message : '排序失败')
    }
  }

  const removePhoto = async (album: Album, photoId: number) => {
    try {
      await deletePhoto(photoId)
      void reloadDetail(album.id)
    } catch (err) {
      message.error(err instanceof Error ? err.message : '删除失败')
    }
  }

  const enqueueUpload = (album: Album, file: File) => {
    queueRef.current = queueRef.current
      .then(() => uploadPhoto(album.id, file))
      .then(() => {
        message.success(`${file.name} 已上传`)
        return reloadDetail(album.id)
      })
      .catch((err) => {
        message.error(err instanceof Error ? `${file.name}: ${err.message}` : `${file.name} 上传失败`)
      })
  }

  return (
    <>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>相册</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openMeta('new')}>
          新建相册
        </Button>
      </Space>
      <Table<AlbumRow>
        rowKey="id"
        loading={loading}
        dataSource={rows}
        pagination={false}
        columns={[
          {
            title: '封面',
            dataIndex: 'cover',
            width: 90,
            render: (v: string | null | undefined) =>
              v ? <img src={v} alt="" style={{ width: 64, height: 44, objectFit: 'cover', borderRadius: 6 }} /> : '—',
          },
          { title: '标题', dataIndex: 'title', ellipsis: true },
          { title: '公开', dataIndex: 'is_public', width: 70, render: (v: boolean, r) => <VisibilitySwitch resource="albums" id={r.id} value={v} onChanged={() => void load()} /> },
          { title: 'slug', dataIndex: 'slug', width: 160, ellipsis: true },
          { title: '照片数', dataIndex: 'photo_count', width: 90, render: (v: number | undefined) => v ?? 0 },
          {
            title: '创建时间',
            dataIndex: 'created_at',
            width: 120,
            render: (v: string) => new Date(v).toLocaleDateString('zh-CN'),
          },
          {
            title: '操作',
            width: 230,
            render: (_, r) => (
              <Space>
                <Button size="small" type="primary" ghost onClick={() => void reloadDetail(r.id)}>
                  管理照片
                </Button>
                <Button size="small" onClick={() => openMeta(r)}>
                  编辑
                </Button>
                <Popconfirm title="确认删除相册及全部照片？" onConfirm={() => void removeAlbum(r.id)}>
                  <Button size="small" danger>
                    删除
                  </Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />
      <Modal
        title={editing === 'new' ? '新建相册' : '编辑相册'}
        open={editing !== null}
        confirmLoading={saving}
        onOk={() => void saveMeta()}
        onCancel={() => setEditing(null)}
        destroyOnClose
      >
        <Form form={form} layout="vertical" initialValues={{ is_public: true }}>
          <Form.Item name="title" label="标题" rules={[{ required: true }]}>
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
          <Form.Item name="is_public" label="公开" valuePropName="checked" tooltip="关闭后相册和照片仅后台可见">
            <Switch />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
      <Drawer
        title={detail !== null ? `照片管理：${detail.title}` : ''}
        width={880}
        open={detail !== null}
        onClose={() => {
          setDetail(null)
          void load()
        }}
        destroyOnClose
      >
        {detail !== null && (
          <>
            <Upload.Dragger
              multiple
              accept="image/*"
              showUploadList={false}
              beforeUpload={(file) => {
                if (file.size > 15 * 1024 * 1024) {
                  message.error(`${file.name} 超过 15MB`)
                  return Upload.LIST_IGNORE
                }
                enqueueUpload(detail, file)
                return false
              }}
            >
              <p>
                <UploadOutlined /> 拖拽或点击上传（≤15MB/张，后端自动转三档 webp + 提 EXIF）
              </p>
            </Upload.Dragger>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
                gap: 12,
                marginTop: 16,
              }}
            >
              {detail.photos.map((p: Photo, i: number) => (
                <div key={p.id} style={{ border: '1px solid #e5e5e5', borderRadius: 8, overflow: 'hidden' }}>
                  <img src={p.file_400} alt="" style={{ width: '100%', height: 130, objectFit: 'cover', display: 'block' }} />
                  <Space style={{ padding: 8 }} size={0} wrap>
                    {detail.cover_photo_id === p.id ? (
                      <Tag color="green">封面</Tag>
                    ) : (
                      <Button size="small" type="link" onClick={() => void setCover(detail, p.id)}>
                        设封面
                      </Button>
                    )}
                    <Button size="small" type="link" disabled={i === 0} onClick={() => void movePhoto(detail, i, -1)}>
                      ←
                    </Button>
                    <Button
                      size="small"
                      type="link"
                      disabled={i === detail.photos.length - 1}
                      onClick={() => void movePhoto(detail, i, 1)}
                    >
                      →
                    </Button>
                    <Popconfirm title="删除该照片？" onConfirm={() => void removePhoto(detail, p.id)}>
                      <Button size="small" type="link" danger>
                        删除
                      </Button>
                    </Popconfirm>
                  </Space>
                </div>
              ))}
              {!detail.photos.length && <p style={{ color: '#999' }}>暂无照片。</p>}
            </div>
          </>
        )}
      </Drawer>
    </>
  )
}
