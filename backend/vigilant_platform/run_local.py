"""Single-command local server: SQLite + seed + uvicorn (see scripts/run_backend.py)."""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path


def main() -> None:
    backend = Path(__file__).resolve().parent.parent
    (backend / "data").mkdir(parents=True, exist_ok=True)

    os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///./data/vigilant.db")
    os.environ.setdefault("REDIS_URL", "")
    os.environ.setdefault("ENVIRONMENT", "development")

    os.chdir(backend)
    if str(backend) not in sys.path:
        sys.path.insert(0, str(backend))

    seed = backend / "scripts" / "seed_data.py"
    rc = subprocess.call([sys.executable, str(seed)], cwd=backend, env=os.environ.copy())
    if rc != 0:
        sys.exit(rc)

    os.execvp(
        sys.executable,
        [
            sys.executable,
            "-m",
            "uvicorn",
            "vigilant_platform.main:app",
            "--reload",
            "--host",
            "0.0.0.0",
            "--port",
            "8000",
        ],
    )


if __name__ == "__main__":
    main()
