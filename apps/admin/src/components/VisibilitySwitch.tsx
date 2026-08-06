import { App, Switch, Tooltip } from 'antd'
import { useState } from 'react'
import { setVisibility, type VisibilityResource } from '../api'

type Props = {
  resource: VisibilityResource
  id: number
  value: boolean
  onChanged: () => void
}

export default function VisibilitySwitch({ resource, id, value, onChanged }: Props) {
  const { message } = App.useApp()
  const [loading, setLoading] = useState(false)

  const toggle = async (next: boolean) => {
    setLoading(true)
    try {
      await setVisibility(resource, id, next)
      message.success(next ? '已设为公开' : '已设为私密')
      onChanged()
    } catch (err) {
      message.error(err instanceof Error ? err.message : '修改失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Tooltip title={value ? '公开访问；关闭后仅后台可见' : '仅后台可见；不会改变发布时间'}>
      <Switch size="small" checked={value} loading={loading} onChange={(next) => void toggle(next)} />
    </Tooltip>
  )
}
