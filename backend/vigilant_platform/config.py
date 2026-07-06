from functools import lru_cache
from typing import Annotated, Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "TCS Vigilant AI"
    environment: Literal["development", "staging", "production"] = "development"
    secret_key: str = "change-me-in-production-use-openssl-rand-hex-32"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60

    # Default: SQLite under ./data (no Docker/Postgres required). Override with DATABASE_URL for Postgres.
    database_url: str = "sqlite+aiosqlite:///./data/vigilant.db"
    # Empty = do not connect to Redis (local dev). Set redis://... for streams / worker.
    redis_url: str = ""

    # Copilot: set OPENAI_API_KEY and/or Bedrock; set LLM_ENABLED=false for template-only (no API calls)
    openai_api_key: str | None = None
    openai_model: str = "gpt-4o-mini"
    llm_enabled: bool = True
    default_llm_provider: Literal["openai", "bedrock"] = "openai"
    # Comma-separated in .env / docker-compose (e.g. openai,bedrock). JSON arrays also accepted.
    enabled_llm_providers: Annotated[list[str], NoDecode] = ["openai", "bedrock"]

    # AWS Bedrock (uses IAM / ~/.aws credentials locally)
    bedrock_enabled: bool = False
    aws_region: str = "us-east-1"
    bedrock_model_id: str = "us.anthropic.claude-sonnet-4-5-20250929-v1:0"

    @field_validator("enabled_llm_providers", mode="before")
    @classmethod
    def _parse_enabled_llm_providers(cls, value: object) -> list[str]:
        if value is None:
            return ["openai", "bedrock"]
        if isinstance(value, str):
            raw = value.strip()
            if raw.startswith("["):
                import json

                parsed = json.loads(raw)
                if isinstance(parsed, list):
                    return [str(p).strip().lower() for p in parsed if str(p).strip()]
            return [p.strip().lower() for p in raw.split(",") if p.strip()]
        if isinstance(value, list):
            return [str(p).strip().lower() for p in value if str(p).strip()]
        return ["openai", "bedrock"]

    # Default admin password hash for local seed (overridable)
    default_admin_password: str = "ChangeMe!Vigilant1"

    # Event bus
    event_stream_prefix: str = "vigilant"
    consumer_group: str = "platform-workers"


@lru_cache
def get_settings() -> Settings:
    return Settings()
