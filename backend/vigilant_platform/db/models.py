"""SQLAlchemy ORM — domain entities with temporal fields where needed."""

from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from vigilant_platform.db.session import Base


def _uuid() -> uuid.UUID:
    return uuid.uuid4()


class ProviderGroup(Base):
    __tablename__ = "provider_groups"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String(256), nullable=False)
    external_id: Mapped[str | None] = mapped_column(String(128), index=True)


class Specialty(Base):
    __tablename__ = "specialties"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(256), nullable=False)


class Facility(Base):
    __tablename__ = "facilities"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String(512), nullable=False)
    place_of_service: Mapped[str | None] = mapped_column(String(8))
    region_code: Mapped[str | None] = mapped_column(String(32))


class Network(Base):
    __tablename__ = "networks"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String(256), nullable=False)
    product_line: Mapped[str | None] = mapped_column(String(128))


class Provider(Base):
    __tablename__ = "providers"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    npi: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(512), nullable=False)
    group_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("provider_groups.id"))
    specialty_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("specialties.id"))
    network_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("networks.id"))
    region_code: Mapped[str | None] = mapped_column(String(32))
    phi_notes: Mapped[str | None] = mapped_column(Text)  # masked in API for restricted roles

    group = relationship("ProviderGroup")
    specialty = relationship("Specialty")
    network = relationship("Network")


class Contract(Base):
    __tablename__ = "contracts"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    network_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("networks.id"), index=True)
    name: Mapped[str] = mapped_column(String(512), nullable=False)
    effective_from: Mapped[date] = mapped_column(Date, nullable=False)
    effective_to: Mapped[date | None] = mapped_column(Date)


class RateSchedule(Base):
    __tablename__ = "rate_schedules"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    contract_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("contracts.id"), index=True)
    code_pattern: Mapped[str] = mapped_column(String(64), nullable=False)
    unit_rate: Mapped[Decimal] = mapped_column(Numeric(18, 4), nullable=False)
    effective_from: Mapped[date] = mapped_column(Date, nullable=False)


class ProcedureCode(Base):
    __tablename__ = "procedure_codes"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    code: Mapped[str] = mapped_column(String(16), unique=True, nullable=False)
    code_type: Mapped[str] = mapped_column(String(16), nullable=False)  # CPT, HCPCS
    description: Mapped[str | None] = mapped_column(String(512))


class DiagnosisCode(Base):
    __tablename__ = "diagnosis_codes"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    code: Mapped[str] = mapped_column(String(16), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(String(512))


class DRG(Base):
    __tablename__ = "drgs"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    code: Mapped[str] = mapped_column(String(16), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(String(512))


class Claim(Base):
    __tablename__ = "claims"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    claim_number: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    provider_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("providers.id"), index=True)
    facility_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("facilities.id"))
    service_from: Mapped[date] = mapped_column(Date, nullable=False)
    service_to: Mapped[date | None] = mapped_column(Date)
    claim_type: Mapped[str] = mapped_column(String(16), nullable=False)  # PROF, INST
    in_network: Mapped[bool] = mapped_column(Boolean, default=True)
    admission_type: Mapped[str | None] = mapped_column(String(32))
    visit_type: Mapped[str | None] = mapped_column(String(64))
    total_allowed: Mapped[Decimal] = mapped_column(Numeric(18, 2), default=Decimal("0"))
    total_paid: Mapped[Decimal] = mapped_column(Numeric(18, 2), default=Decimal("0"))
    drg_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("drgs.id"))
    raw_metadata: Mapped[dict[str, Any] | None] = mapped_column(JSON)

    provider = relationship("Provider")
    lines = relationship("ClaimLine", back_populates="claim")


class ClaimLine(Base):
    __tablename__ = "claim_lines"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    claim_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("claims.id"), index=True)
    line_number: Mapped[int] = mapped_column(Integer, nullable=False)
    procedure_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("procedure_codes.id"))
    diagnosis_ids: Mapped[list[str] | None] = mapped_column(JSON)
    units: Mapped[Decimal] = mapped_column(Numeric(12, 4), default=Decimal("1"))
    modifiers: Mapped[list[str] | None] = mapped_column(JSON)
    place_of_service: Mapped[str | None] = mapped_column(String(8))
    allowed: Mapped[Decimal] = mapped_column(Numeric(18, 2), default=Decimal("0"))
    paid: Mapped[Decimal] = mapped_column(Numeric(18, 2), default=Decimal("0"))

    claim = relationship("Claim", back_populates="lines")


class Encounter(Base):
    __tablename__ = "encounters"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    provider_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("providers.id"), index=True)
    facility_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("facilities.id"))
    encounter_date: Mapped[date] = mapped_column(Date, nullable=False)
    site_of_care: Mapped[str] = mapped_column(String(32), nullable=False)  # IP, OP, ASC, HHA
    raw_metadata: Mapped[dict[str, Any] | None] = mapped_column(JSON)


class Appeal(Base):
    __tablename__ = "appeals"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    claim_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("claims.id"), index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    amount: Mapped[Decimal | None] = mapped_column(Numeric(18, 2))


class Denial(Base):
    __tablename__ = "denials"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    claim_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("claims.id"), index=True)
    reason_code: Mapped[str] = mapped_column(String(32), nullable=False)
    amount: Mapped[Decimal | None] = mapped_column(Numeric(18, 2))


class PriorAuthorization(Base):
    __tablename__ = "prior_authorizations"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    provider_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("providers.id"), index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    procedure_code: Mapped[str | None] = mapped_column(String(16))


class ProviderInteraction(Base):
    __tablename__ = "provider_interactions"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    provider_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("providers.id"), index=True)
    channel: Mapped[str] = mapped_column(String(32), nullable=False)  # phone, chat, portal, api
    reason: Mapped[str | None] = mapped_column(String(256))
    duration_sec: Mapped[int | None] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    resolved_digital: Mapped[bool] = mapped_column(Boolean, default=False)


class PortalSession(Base):
    __tablename__ = "portal_sessions"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    provider_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("providers.id"), index=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    features_used: Mapped[list[str] | None] = mapped_column(JSON)


class APITransaction(Base):
    __tablename__ = "api_transactions"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    provider_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("providers.id"), index=True)
    endpoint: Mapped[str] = mapped_column(String(256), nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status_code: Mapped[int] = mapped_column(Integer, nullable=False)


class SupportCase(Base):
    __tablename__ = "support_cases"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    provider_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("providers.id"), index=True)
    category: Mapped[str] = mapped_column(String(128), nullable=False)
    opened_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class DigitalFeature(Base):
    __tablename__ = "digital_features"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    key: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(256), nullable=False)
    channel: Mapped[str] = mapped_column(String(32), nullable=False)


class PeerGroup(Base):
    __tablename__ = "peer_groups"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String(256), nullable=False)
    definition: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    effective_from: Mapped[date] = mapped_column(Date, nullable=False)


class Benchmark(Base):
    __tablename__ = "benchmarks"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    metric_key: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    segment: Mapped[str] = mapped_column(String(128), nullable=False)
    value: Mapped[Decimal] = mapped_column(Numeric(18, 6), nullable=False)
    period_start: Mapped[date] = mapped_column(Date, nullable=False)


class PolicyDocument(Base):
    __tablename__ = "policy_documents"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    title: Mapped[str] = mapped_column(String(512), nullable=False)
    version: Mapped[str] = mapped_column(String(32), nullable=False)
    body_text: Mapped[str | None] = mapped_column(Text)
    embedding_id: Mapped[str | None] = mapped_column(String(128))  # external vector ref
    effective_from: Mapped[date] = mapped_column(Date, nullable=False)


class ContractClause(Base):
    __tablename__ = "contract_clauses"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    contract_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("contracts.id"), index=True)
    clause_type: Mapped[str] = mapped_column(String(64), nullable=False)
    text: Mapped[str | None] = mapped_column(Text)


class CostMetric(Base):
    __tablename__ = "cost_metrics"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    provider_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("providers.id"), index=True)
    period_start: Mapped[date] = mapped_column(Date, nullable=False)
    period_end: Mapped[date] = mapped_column(Date, nullable=False)
    pmpm: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    per_encounter: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    in_network_pct: Mapped[Decimal | None] = mapped_column(Numeric(7, 4))
    ip_op_ratio: Mapped[Decimal | None] = mapped_column(Numeric(7, 4))
    site_of_care_mix: Mapped[dict[str, Any] | None] = mapped_column(JSON)


class QualityMetric(Base):
    __tablename__ = "quality_metrics"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    provider_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("providers.id"), index=True)
    period_start: Mapped[date] = mapped_column(Date, nullable=False)
    metric_key: Mapped[str] = mapped_column(String(128), nullable=False)
    value: Mapped[Decimal] = mapped_column(Numeric(18, 6), nullable=False)


class OutcomeMetric(Base):
    __tablename__ = "outcome_metrics"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    intervention_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("interventions.id"))
    metric_key: Mapped[str] = mapped_column(String(128), nullable=False)
    value: Mapped[Decimal] = mapped_column(Numeric(18, 6), nullable=False)
    observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class User(Base):
    __tablename__ = "users"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    email: Mapped[str] = mapped_column(String(256), unique=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(256), nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class FeatureSnapshot(Base):
    """Materialized features for ML / analytics (serving zone)."""

    __tablename__ = "feature_snapshots"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    entity_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    entity_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False, index=True)
    window_end: Mapped[date] = mapped_column(Date, nullable=False)
    features: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    version: Mapped[str] = mapped_column(String(32), default="v1")


Index(
    "ix_feature_snapshots_entity_window",
    FeatureSnapshot.entity_type,
    FeatureSnapshot.entity_id,
    FeatureSnapshot.window_end,
)


class Alert(Base):
    __tablename__ = "alerts"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    severity: Mapped[str] = mapped_column(String(16), nullable=False)
    title: Mapped[str] = mapped_column(String(512), nullable=False)
    body: Mapped[str | None] = mapped_column(Text)
    provider_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("providers.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="open")


class EvidenceArtifact(Base):
    __tablename__ = "evidence_artifacts"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    kind: Mapped[str] = mapped_column(String(64), nullable=False)
    reference: Mapped[str | None] = mapped_column(String(512))
    payload: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class Recommendation(Base):
    __tablename__ = "recommendations"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    title: Mapped[str] = mapped_column(String(512), nullable=False)
    narrative: Mapped[str | None] = mapped_column(Text)
    rec_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    provider_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("providers.id"), index=True)
    priority_score: Mapped[Decimal] = mapped_column(Numeric(10, 4), nullable=False)
    confidence: Mapped[Decimal] = mapped_column(Numeric(7, 4), nullable=False)
    urgency: Mapped[str] = mapped_column(String(16), nullable=False)
    owner_team: Mapped[str] = mapped_column(String(64), nullable=False)
    estimated_impact_usd: Mapped[Decimal | None] = mapped_column(Numeric(18, 2))
    impacted_metrics: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    evidence_ids: Mapped[list[str] | None] = mapped_column(JSON)
    agent_trace: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    human_review_required: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(String(32), default="pending")  # pending, approved, rejected
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    policy_version_refs: Mapped[list[str] | None] = mapped_column(JSON)


class Investigation(Base):
    __tablename__ = "investigations"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    recommendation_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("recommendations.id"))
    provider_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("providers.id"), index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    opened_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    closure_reason: Mapped[str | None] = mapped_column(Text)
    assignee: Mapped[str | None] = mapped_column(String(128))


class Intervention(Base):
    __tablename__ = "interventions"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    recommendation_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("recommendations.id"))
    title: Mapped[str] = mapped_column(String(512), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    baseline: Mapped[dict[str, Any] | None] = mapped_column(JSON)


class AgentRun(Base):
    __tablename__ = "agent_runs"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    workflow_name: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    state: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    trace_log: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class FeedbackRecord(Base):
    __tablename__ = "feedback_records"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    recommendation_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("recommendations.id"), index=True)
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    label: Mapped[str] = mapped_column(String(32), nullable=False)  # tp, fp, quality
    comment: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class AuditRecord(Base):
    __tablename__ = "audit_records"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    actor_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    action: Mapped[str] = mapped_column(String(64), nullable=False)
    resource_type: Mapped[str] = mapped_column(String(64), nullable=False)
    resource_id: Mapped[str] = mapped_column(String(64), nullable=False)
    payload: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class IngestionBatch(Base):
    __tablename__ = "ingestion_batches"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    source: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    record_count: Mapped[int] = mapped_column(Integer, default=0)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    lineage: Mapped[dict[str, Any] | None] = mapped_column(JSON)


class DataLineageEdge(Base):
    __tablename__ = "data_lineage_edges"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    from_ref: Mapped[str] = mapped_column(String(256), nullable=False)
    to_ref: Mapped[str] = mapped_column(String(256), nullable=False)
    transform: Mapped[str] = mapped_column(String(128), nullable=False)
    batch_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("ingestion_batches.id"))


class HITLReview(Base):
    __tablename__ = "hitl_reviews"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    recommendation_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("recommendations.id"), index=True)
    reviewer_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    decision: Mapped[str] = mapped_column(String(16), nullable=False)  # approve, reject
    override_reason: Mapped[str | None] = mapped_column(Text)
    annotation: Mapped[str | None] = mapped_column(Text)
    decided_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class Notification(Base):
    __tablename__ = "notifications"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    channel: Mapped[str] = mapped_column(String(32), nullable=False)
    payload: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ModelRegistryEntry(Base):
    __tablename__ = "model_registry"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    version: Mapped[str] = mapped_column(String(32), nullable=False)
    artifact_uri: Mapped[str | None] = mapped_column(String(512))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    __table_args__ = (UniqueConstraint("name", "version", name="uq_model_version"),)


# --- Coding intensity & upcoding detection engine ---


class ClaimAdjudicationEvent(Base):
    """Lifecycle events driving async analysis (submission, denial, pend, appeal, reimbursement change)."""

    __tablename__ = "claim_adjudication_events"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    claim_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("claims.id"), index=True)
    event_type: Mapped[str] = mapped_column(
        String(32), nullable=False, index=True
    )  # submitted, denied, pended, appealed, reimbursement_changed
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    amount_delta: Mapped[Decimal | None] = mapped_column(Numeric(18, 2))
    reason_code: Mapped[str | None] = mapped_column(String(64))
    correlation_id: Mapped[str | None] = mapped_column(String(64), index=True)
    payload: Mapped[dict[str, Any] | None] = mapped_column(JSON)


class ClaimAnomalyAnalysis(Base):
    """Deterministic claim/line anomaly output + scores (no LLM in core scoring)."""

    __tablename__ = "claim_anomaly_analyses"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    claim_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("claims.id"), index=True)
    provider_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("providers.id"), index=True)
    analyzed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    claim_suspicion_score: Mapped[Decimal] = mapped_column(Numeric(7, 4), nullable=False)  # 0-100
    provider_suspicion_score: Mapped[Decimal | None] = mapped_column(Numeric(7, 4))
    rule_hits: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    line_evaluations: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    statistical_scores: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    evidence_artifact_ids: Mapped[list[str] | None] = mapped_column(JSON)
    optional_narrative: Mapped[str | None] = mapped_column(Text)  # LLM-only when enabled
    analysis_version: Mapped[str] = mapped_column(String(32), default="v1")


Index(
    "ix_claim_anomaly_claim_analyzed",
    ClaimAnomalyAnalysis.claim_id,
    ClaimAnomalyAnalysis.analyzed_at,
)


class ProviderBehaviorProfile(Base):
    """Longitudinal coding mix, adjudication counts, drift flags, composite scores."""

    __tablename__ = "provider_behavior_profiles"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    provider_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("providers.id"), index=True)
    period_start: Mapped[date] = mapped_column(Date, nullable=False)
    period_end: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    coding_mix: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    denial_count: Mapped[int] = mapped_column(Integer, default=0)
    pend_count: Mapped[int] = mapped_column(Integer, default=0)
    appeal_count: Mapped[int] = mapped_column(Integer, default=0)
    overturn_count: Mapped[int] = mapped_column(Integer, default=0)
    reimbursement_trend: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    policy_trigger_count: Mapped[int] = mapped_column(Integer, default=0)
    drift_flags: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    scores: Mapped[dict[str, Any] | None] = mapped_column(JSON)


Index(
    "ix_provider_behavior_provider_period",
    ProviderBehaviorProfile.provider_id,
    ProviderBehaviorProfile.period_end,
)


class PeerBenchmarkCell(Base):
    """Precomputed peer distribution cells for benchmarking."""

    __tablename__ = "peer_benchmark_cells"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    segment_key: Mapped[str] = mapped_column(String(256), nullable=False, index=True)
    metric_key: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    p50: Mapped[Decimal | None] = mapped_column(Numeric(18, 6))
    p90: Mapped[Decimal | None] = mapped_column(Numeric(18, 6))
    p95: Mapped[Decimal | None] = mapped_column(Numeric(18, 6))
    mean: Mapped[Decimal | None] = mapped_column(Numeric(18, 6))
    std: Mapped[Decimal | None] = mapped_column(Numeric(18, 6))
    sample_size: Mapped[int] = mapped_column(Integer, default=0)
    period_end: Mapped[date] = mapped_column(Date, nullable=False, index=True)


Index(
    "ix_peer_benchmark_segment_metric_period",
    PeerBenchmarkCell.segment_key,
    PeerBenchmarkCell.metric_key,
    PeerBenchmarkCell.period_end,
)


class PolicyGapFinding(Base):
    """Repeated rejection/miss scenarios suggesting policy or edit gaps."""

    __tablename__ = "policy_gap_findings"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    scenario_signature: Mapped[str] = mapped_column(String(256), nullable=False, index=True)
    occurrence_count: Mapped[int] = mapped_column(Integer, default=0)
    affected_claim_count: Mapped[int] = mapped_column(Integer, default=0)
    policy_gap_score: Mapped[Decimal] = mapped_column(Numeric(10, 4), nullable=False)
    recommendation: Mapped[str | None] = mapped_column(Text)
    business_rationale: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(32), default="open")
    evidence: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class CodingAnalysisRun(Base):
    """End-to-end pipeline run for a trigger (claim event or manual)."""

    __tablename__ = "coding_analysis_runs"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    claim_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("claims.id"), index=True)
    provider_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("providers.id"), index=True)
    trigger_event_type: Mapped[str] = mapped_column(String(64), nullable=False)
    correlation_id: Mapped[str | None] = mapped_column(String(64), index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False)  # running, completed, failed
    stage_states: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    composite_scores: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ActionOutcomeSnapshot(Base):
    """Closed-loop outcome measurements after intervention / policy change."""

    __tablename__ = "action_outcome_snapshots"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    intervention_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("interventions.id"), index=True)
    recommendation_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("recommendations.id"), index=True)
    provider_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("providers.id"), index=True)
    measured_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    denial_rate: Mapped[Decimal | None] = mapped_column(Numeric(7, 4))
    coding_intensity_proxy: Mapped[Decimal | None] = mapped_column(Numeric(18, 6))
    reimbursement_total: Mapped[Decimal | None] = mapped_column(Numeric(18, 2))
    behavior_drift_score: Mapped[Decimal | None] = mapped_column(Numeric(10, 4))
    metrics: Mapped[dict[str, Any] | None] = mapped_column(JSON)


class RecommendationLifecycleEvent(Base):
    """Accept / reject / complete tracking for coding recommendations."""

    __tablename__ = "recommendation_lifecycle_events"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    recommendation_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("recommendations.id"), index=True)
    action: Mapped[str] = mapped_column(String(32), nullable=False)  # accepted, rejected, completed
    actor_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class CodingInvestigationCase(Base):
    """Operational investigation opened from the coding intensity workbench (distinct from generic Investigation)."""

    __tablename__ = "coding_investigation_cases"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    claim_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("claims.id"), index=True)
    provider_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("providers.id"), index=True)
    anomaly_analysis_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("claim_anomaly_analyses.id"), index=True
    )
    title: Mapped[str] = mapped_column(String(512), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)  # open, in_progress, closed
    reviewer_notes: Mapped[str | None] = mapped_column(Text)
    outcome: Mapped[str | None] = mapped_column(String(32))  # true_positive, false_positive, inconclusive
    linked_actions: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    opened_by_user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    opened_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


Index(
    "ix_coding_inv_provider_opened",
    CodingInvestigationCase.provider_id,
    CodingInvestigationCase.opened_at,
)


class CPTCodeMaster(Base):
    """Configurable CPT catalog with intensity weights for shift analytics."""

    __tablename__ = "cpt_code_master"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    cpt_code: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(String(512))
    category: Mapped[str | None] = mapped_column(String(128))
    procedure_range: Mapped[str | None] = mapped_column(String(64), index=True)
    weight: Mapped[Decimal] = mapped_column(Numeric(10, 4), nullable=False)


class ProviderCodingSnapshot(Base):
    """Provider CPT frequencies and dollars by year for shift analysis."""

    __tablename__ = "provider_coding_snapshots"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    provider_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("providers.id"), index=True)
    cpt_code: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    snapshot_year: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    frequency: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    paid_amount: Mapped[Decimal] = mapped_column(Numeric(18, 2), default=Decimal("0"))
    denied_amount: Mapped[Decimal] = mapped_column(Numeric(18, 2), default=Decimal("0"))
    weight: Mapped[Decimal] = mapped_column(Numeric(10, 4), nullable=False, default=Decimal("1"))
    claim_icn: Mapped[str | None] = mapped_column(String(64))


Index(
    "ix_provider_coding_snapshot_uniqueish",
    ProviderCodingSnapshot.provider_id,
    ProviderCodingSnapshot.snapshot_year,
    ProviderCodingSnapshot.cpt_code,
)


class CodingIntensityAnalysis(Base):
    """Persisted year-over-year coding intensity shift analyses."""

    __tablename__ = "coding_intensity_analyses"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    provider_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("providers.id"), index=True)
    baseline_score: Mapped[Decimal] = mapped_column(Numeric(10, 4), nullable=False)
    comparison_score: Mapped[Decimal] = mapped_column(Numeric(10, 4), nullable=False)
    shift: Mapped[Decimal] = mapped_column(Numeric(10, 4), nullable=False)
    peer_deviation: Mapped[Decimal | None] = mapped_column(Numeric(10, 4))
    severity: Mapped[str] = mapped_column(String(16), nullable=False, default="low")
    financial_exposure: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0"))
    explanation: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    procedure_range: Mapped[str | None] = mapped_column(String(64), index=True)
    baseline_year: Mapped[int] = mapped_column(Integer, nullable=False)
    comparison_year: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class CodingIntensityInvestigationCase(Base):
    """Program Integrity case created from coding intensity shift findings."""

    __tablename__ = "coding_intensity_investigation_cases"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=_uuid)
    provider_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("providers.id"), index=True)
    severity: Mapped[str] = mapped_column(String(16), nullable=False)
    exposure: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="open")
    assignee: Mapped[str | None] = mapped_column(String(128))
    comments: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    hitl_history: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
