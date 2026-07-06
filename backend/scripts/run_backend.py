#!/usr/bin/env python3
"""One command to run the API locally (SQLite + seed + uvicorn)."""

from __future__ import annotations

import sys
from pathlib import Path

_backend = Path(__file__).resolve().parent.parent
if str(_backend) not in sys.path:
    sys.path.insert(0, str(_backend))

from vigilant_platform.run_local import main

if __name__ == "__main__":
    main()
