import { CloudUploadOutlined, CopyOutlined, DeleteOutlined } from '@ant-design/icons'
import { App, Button, Card, Descriptions, Popconfirm, Space, Table, Tag, Typography, Upload } from 'antd'
import { useCallback, useEffect, useState } from 'react'
import {
  deleteSiteImage, geoStatus, listSiteImages, uploadGeo, uploadSiteImage,
  type GeoKind, type GeoStatus, type SiteImage,
} from '../api'

const fmtSize = (n: number | null | undefined) =>
  n == null ? '—' : n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`
const fmtTime = (s: string | null | undefined) => (s ? new Date(s).toLocaleString('zh-CN') : '—')

export default function AssetsPage() {
  const { message } = App.useApp()
  const [maps, setMaps] = useState<Record<GeoKind, GeoStatus | null>>({ provinces: null, cities: null })
  const [images, setImages] = useState<SiteImage[]>([])
  const [geoBusy, setGeoBusy] = useState<GeoKind | null>(null)
  const [imgBusy, setImgBusy] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const [provinces, cities, list] = await Promise.all([
        geoStatus('provinces'), geoStatus('cities'), listSiteImages(),
      ])
      setMaps({ provinces, cities })
      setImages(list)
    } catch (e) {
      message.error(e instanceof Error ? e.message : '加载失败')
    }
  }, [message])

  useEffect(() => { void refresh() }, [refresh])

  const onGeoFile = (kind: GeoKind, file: File) => {
    setGeoBusy(kind)
    uploadGeo(kind, file)
      .then((status) => {
        setMaps((prev) => ({ ...prev, [kind]: status }))
        message.success(kind === 'provinces' ? '全国省级边界已更新' : '全国市级边界已更新')
      })
      .catch((e) => message.error(e instanceof Error ? e.message : '上传失败'))
      .finally(() => setGeoBusy(null))
    return false
  }

  const onImageFile = (file: File) => {
    setImgBusy(true)
    uploadSiteImage(file)
      .then((item) => {
        setImages((prev) => [...prev.filter((x) => x.name !== item.name), item].sort((a, b) => a.name.localeCompare(b.name)))
        message.success(`已上传 ${item.name}`)
      })
      .catch((e) => message.error(e instanceof Error ? e.message : '上传失败'))
      .finally(() => setImgBusy(false))
    return false
  }

  const copyUrl = (url: string) => { void navigator.clipboard.writeText(url).then(() => message.success('已复制 URL')) }
  const removeImage = (name: string) => {
    void deleteSiteImage(name)
      .then(() => { setImages((prev) => prev.filter((x) => x.name !== name)); message.success('已删除') })
      .catch((e) => message.error(e instanceof Error ? e.message : '删除失败'))
  }

  const mapCard = (kind: GeoKind, title: string, description: string) => {
    const status = maps[kind]
    return (
      <Card size="small" title={title} style={{ flex: '1 1 340px' }}>
        <Space direction="vertical" size={12} style={{ display: 'flex' }}>
          <Descriptions column={1} size="small">
            <Descriptions.Item label="状态">{status?.exists ? <Tag color="green">已上传</Tag> : <Tag color="orange">未上传</Tag>}</Descriptions.Item>
            <Descriptions.Item label="文件">{status?.url ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="大小">{fmtSize(status?.size)}</Descriptions.Item>
            <Descriptions.Item label="更新时间">{fmtTime(status?.updated_at)}</Descriptions.Item>
          </Descriptions>
          <Typography.Paragraph type="secondary" style={{ margin: 0 }}>{description}</Typography.Paragraph>
          <Upload accept=".json,application/json,application/geo+json" showUploadList={false} beforeUpload={(file) => onGeoFile(kind, file)}>
            <Button type={kind === 'provinces' ? 'primary' : 'default'} icon={<CloudUploadOutlined />} loading={geoBusy === kind}>
              上传 / 替换
            </Button>
          </Upload>
        </Space>
      </Card>
    )
  }

  return (
    <Space direction="vertical" size={16} style={{ display: 'flex' }}>
      <Card title="旅行地图地理数据">
        <Typography.Paragraph type="secondary">
          省级和市级文件分开保存。市级文件只在进入省视图后使用，不会再覆盖全国地图。
        </Typography.Paragraph>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          {mapCard('provinces', '全国省级边界', '用于全国视图和省级热力。应包含约 省/自治区/直辖市 数量的 province 要素，保存为 china.json。')}
          {mapCard('cities', '全国市级边界', '用于点击省份后的市级边界。可上传全国市级 FeatureCollection，保存为 china-cities.json。')}
        </div>
      </Card>
      <Card
        title="站点图片（/media/site/）"
        extra={<Upload accept="image/*" showUploadList={false} multiple beforeUpload={onImageFile}><Button type="primary" icon={<CloudUploadOutlined />} loading={imgBusy}>上传图片</Button></Upload>}
      >
        <Typography.Paragraph type="secondary">
          用于文章封面、作品封面、简介头像等站点静态图片；相册照片请在「相册」页上传。
        </Typography.Paragraph>
        <Table<SiteImage>
          rowKey="name" dataSource={images} pagination={false} size="small" locale={{ emptyText: '还没有站点图片' }}
          columns={[
            { title: '预览', width: 90, render: (_, r) => <img src={r.url} alt={r.name} style={{ height: 40, maxWidth: 72, objectFit: 'cover', borderRadius: 4 }} /> },
            { title: '文件名', dataIndex: 'name' },
            { title: 'URL', dataIndex: 'url', render: (url: string) => <Typography.Text code>{url}</Typography.Text> },
            { title: '大小', width: 90, render: (_, r) => fmtSize(r.size) },
            { title: '更新时间', width: 170, render: (_, r) => fmtTime(r.updated_at) },
            { title: '操作', width: 150, render: (_, r) => <Space><Button size="small" icon={<CopyOutlined />} onClick={() => copyUrl(r.url)}>复制</Button><Popconfirm title={`删除 ${r.name}？引用它的页面会显示裂图。`} onConfirm={() => removeImage(r.name)}><Button size="small" danger icon={<DeleteOutlined />}>删除</Button></Popconfirm></Space> },
          ]}
        />
      </Card>
    </Space>
  )
}
