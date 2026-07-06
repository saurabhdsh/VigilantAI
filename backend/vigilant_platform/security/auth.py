from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

import bcrypt
from jose import JWTError, jwt
from pydantic import BaseModel

from vigilant_platform.config import get_settings

# Bcrypt uses at most the first 72 bytes of UTF-8 input; keep hash/verify aligned.
_BCRYPT_MAX_BYTES = 72


def _password_bytes(password: str) -> bytes:
    raw = password.encode("utf-8")
    return raw[:_BCRYPT_MAX_BYTES] if len(raw) > _BCRYPT_MAX_BYTES else raw


class TokenPayload(BaseModel):
    sub: str
    role: str
    exp: datetime | None = None


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(_password_bytes(plain), hashed.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def hash_password(password: str) -> str:
    return bcrypt.hashpw(_password_bytes(password), bcrypt.gensalt()).decode("utf-8")


def create_access_token(subject: str, role: str, extra: dict[str, Any] | None = None) -> str:
    settings = get_settings()
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
    to_encode: dict[str, Any] = {"sub": subject, "role": role, "exp": int(expire.timestamp())}
    if extra:
        to_encode.update(extra)
    return jwt.encode(to_encode, settings.secret_key, algorithm=settings.jwt_algorithm)


def decode_token(token: str) -> TokenPayload | None:
    try:
        settings = get_settings()
        payload = jwt.decode(token, settings.secret_key, algorithms=[settings.jwt_algorithm])
        return TokenPayload(sub=payload["sub"], role=payload["role"], exp=payload.get("exp"))
    except JWTError:
        return None


def role_can_write(role: str) -> bool:
    return role in ("admin", "analyst", "reviewer")


def role_can_approve(role: str) -> bool:
    return role in ("admin", "reviewer")


def mask_phi_for_role(role: str, text: str | None) -> str | None:
    if role in ("read_only", "analyst") and text:
        return "[REDACTED]"
    return text


def parse_uuid(s: str) -> UUID:
    return UUID(s)
