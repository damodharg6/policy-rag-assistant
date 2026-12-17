"""Create .env from .env.example with a random database password. Never overwrites .env."""

import secrets
import sys
from pathlib import Path


def make_env(folder: Path) -> bool:
    """Return True if a new .env was written."""
    target = folder / ".env"
    if target.exists():
        return False
    example = (folder / ".env.example").read_text()
    if "replace-me" not in example:
        raise ValueError(".env.example has no replace-me password to fill in")
    target.touch(mode=0o600)
    target.write_text(example.replace("replace-me", secrets.token_urlsafe(24)))
    return True


if __name__ == "__main__":
    created = make_env(Path(__file__).resolve().parent.parent)
    sys.stdout.write(
        "Created .env with a random password\n" if created else ".env already exists\n"
    )
