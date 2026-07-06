# Vigilant Platform (Backend)

Python package `vigilant_platform`: APIs, agents, analytics, and services for **TCS Vigilant AI**.

Run API:

```bash
cd backend
uvicorn vigilant_platform.main:app --reload --host 0.0.0.0 --port 8000
```

Seed sample data (requires PostgreSQL):

```bash
python scripts/seed_data.py
```

See repository root `README.md` for full stack and deployment.
