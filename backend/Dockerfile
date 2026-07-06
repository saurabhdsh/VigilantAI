FROM python:3.12-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends gcc libpq-dev \
    && rm -rf /var/lib/apt/lists/*

COPY pyproject.toml README.md ./
COPY vigilant_platform ./vigilant_platform
COPY scripts ./scripts
COPY worker ./worker
COPY tests ./tests

RUN pip install --no-cache-dir -e .

EXPOSE 8000
