/**
 * apps/admin/src/pages/Login.tsx
 * v4.0.0 · 2026-08-05
 * Contract: authenticate admin and redirect to console; no demo credentials.
 * Dependencies: api.login, React Router, Ant Design.
 */
import { ArrowRightOutlined, LockOutlined, UserOutlined } from '@ant-design/icons'
import { App, Button, Card, Form, Input } from 'antd'
import { useState } from 'react';import { Navigate,useNavigate } from 'react-router-dom';import { getToken,login } from '../api'
type LoginForm={username:string;password:string}
export default function Login(){const{message}=App.useApp(),navigate=useNavigate(),[loading,setLoading]=useState(false);if(getToken())return <Navigate to="/" replace/>;const onFinish=async(values:LoginForm)=>{setLoading(true);try{await login(values.username,values.password);navigate('/',{replace:true})}catch(err){message.error(err instanceof Error?err.message:'登录失败')}finally{setLoading(false)}};return <main className="login-page"><section className="login-art"><div><b>LEO LOVI · BLOG CONSOLE</b><h1>Write.<br/>Publish.<br/>Keep growing.</h1><p>写作、整理与发布，都从这里开始。</p></div></section><section className="login-panel"><Card className="login-card"><h2>欢迎回来</h2><p className="subtitle">登录 Leo Lovi · Blog Console</p><Form<LoginForm> layout="vertical" size="large" onFinish={onFinish}><Form.Item name="username" label="用户名" rules={[{required:true,message:'请输入用户名'}]}><Input prefix={<UserOutlined/>} placeholder="用户名" autoComplete="username"/></Form.Item><Form.Item name="password" label="密码" rules={[{required:true,message:'请输入密码'}]}><Input.Password prefix={<LockOutlined/>} placeholder="密码" autoComplete="current-password"/></Form.Item><Button type="primary" htmlType="submit" block loading={loading} icon={<ArrowRightOutlined/>}>进入控制台</Button></Form></Card></section></main>}
