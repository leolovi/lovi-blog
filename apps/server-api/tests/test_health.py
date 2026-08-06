"""健康检查冒烟：TestClient 上下文会走 lifespan（播种失败已在 main 内兑底）"""
from fastapi.testclient import TestClient

from blogv2_api.main import app


def test_health() -> None:
    with TestClient(app) as client:
        resp = client.get("/api/health")
        assert resp.status_code == 200
        assert resp.json() == {"status": "ok"}
