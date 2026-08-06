"""应用级 IP 限速器；必须被 main 注册中间件和异常处理器。"""
from slowapi import Limiter
from slowapi.util import get_remote_address

# 不设置全局默认限额：只严格限制登录等高风险端点。
limiter = Limiter(key_func=get_remote_address, default_limits=[])
