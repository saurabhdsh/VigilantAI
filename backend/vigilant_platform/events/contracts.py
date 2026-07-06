"""Event contracts — versioned payloads for bus abstraction (Kafka/Event Hubs compatible shape)."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field


class EventEnvelope(BaseModel):
    event_id: UUID
    event_type: str
    schema_version: str = "1.0"
    occurred_at: datetime
    correlation_id: str | None = None
    trace_id: str | None = None
    producer: str
    payload: dict[str, Any]


class ClaimsIngestedPayload(BaseModel):
    batch_id: UUID
    claim_ids: list[UUID]
    source: str
    idempotency_key: str


class FeaturesRefreshedPayload(BaseModel):
    entity_type: Literal["provider", "network", "facility"]
    entity_id: UUID
    window_end: str
    feature_version: str


class AnomalyDetectedPayload(BaseModel):
    provider_id: UUID | None
    anomaly_type: str
    metric_key: str
    score: float
    window: str


class RecommendationCreatedPayload(BaseModel):
    recommendation_id: UUID
    rec_type: str
    priority_score: float
    human_review_required: bool


class OutcomeRecordedPayload(BaseModel):
    recommendation_id: UUID | None
    intervention_id: UUID | None
    metrics: dict[str, float]
    recorded_at: datetime | None = None
