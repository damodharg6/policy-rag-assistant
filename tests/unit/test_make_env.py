import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("make_env", ROOT / "scripts" / "make_env.py")
assert spec is not None and spec.loader is not None
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


def test_creates_a_private_file_with_a_random_password(tmp_path: Path) -> None:
    (tmp_path / ".env.example").write_text((ROOT / ".env.example").read_text())
    assert module.make_env(tmp_path) is True
    env = tmp_path / ".env"
    assert "replace-me" not in env.read_text()
    assert env.stat().st_mode & 0o077 == 0


def test_never_overwrites_an_existing_file(tmp_path: Path) -> None:
    (tmp_path / ".env.example").write_text("POSTGRES_PASSWORD=replace-me\n")
    (tmp_path / ".env").write_text("mine")
    assert module.make_env(tmp_path) is False
    assert (tmp_path / ".env").read_text() == "mine"
