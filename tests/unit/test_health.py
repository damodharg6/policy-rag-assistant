from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from policy_rag.api.app import create_app
from policy_rag.db import DatabaseNotReadyError, DatabaseStatus


class FakeDatabase:
    def __init__(self, result: DatabaseStatus | Exception) -> None:
        self._result = result
        self.calls = 0

    def check(self) -> DatabaseStatus:
        self.calls += 1
        if isinstance(self._result, Exception):
            raise self._result
        return self._result


def test_health_is_ok_when_the_database_is_ready() -> None:
    client = TestClient(create_app(FakeDatabase(DatabaseStatus("18.0", "1.0.0"))))
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["pgvector_version"] == "1.0.0"


def test_health_is_503_and_hides_the_reason_when_the_database_is_down() -> None:
    error = OperationalError("connect", {}, Exception("user policy_rag at secret-host"))
    response = TestClient(create_app(FakeDatabase(error))).get("/health")
    assert response.status_code == 503
    assert response.json()["database"] == "unavailable"
    assert "secret-host" not in response.text


def test_health_is_503_when_pgvector_is_missing() -> None:
    response = TestClient(create_app(FakeDatabase(DatabaseNotReadyError("x")))).get("/health")
    assert response.status_code == 503


def test_live_does_not_touch_the_database() -> None:
    database = FakeDatabase(RuntimeError("must not be called"))
    assert TestClient(create_app(database)).get("/health/live").json() == {"status": "ok"}
    assert database.calls == 0
