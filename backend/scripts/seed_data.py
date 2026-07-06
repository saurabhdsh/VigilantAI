"""Seed realistic sample data for journeys A–D — run after DB init."""

from __future__ import annotations

import asyncio
import calendar
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from uuid import UUID, uuid4

# Stable IDs for Sarah Chen (cardiology anchor) professional claims PRO-2026-104821-01 … 12 — use after a fresh seed.
SEEDED_CARDIOLOGY_CLAIM_IDS = [
    UUID("cafe0001-0000-4000-8000-000000000001"),
    UUID("cafe0001-0000-4000-8000-000000000002"),
    UUID("cafe0001-0000-4000-8000-000000000003"),
    UUID("cafe0001-0000-4000-8000-000000000004"),
    UUID("cafe0001-0000-4000-8000-000000000005"),
    UUID("cafe0001-0000-4000-8000-000000000006"),
    UUID("cafe0001-0000-4000-8000-000000000007"),
    UUID("cafe0001-0000-4000-8000-000000000008"),
    UUID("cafe0001-0000-4000-8000-000000000009"),
    UUID("cafe0001-0000-4000-8000-00000000000a"),
    UUID("cafe0001-0000-4000-8000-00000000000b"),
    UUID("cafe0001-0000-4000-8000-00000000000c"),
]

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from vigilant_platform.config import get_settings
from vigilant_platform.db.models import (
    ActionOutcomeSnapshot,
    Alert,
    APITransaction,
    AuditRecord,
    Benchmark,
    Claim,
    ClaimAdjudicationEvent,
    ClaimAnomalyAnalysis,
    ClaimLine,
    CodingIntensityAnalysis,
    CodingIntensityInvestigationCase,
    CodingInvestigationCase,
    Contract,
    CostMetric,
    Denial,
    DigitalFeature,
    DRG,
    Encounter,
    Facility,
    FeatureSnapshot,
    HITLReview,
    Intervention,
    Network,
    PeerBenchmarkCell,
    PolicyDocument,
    PolicyGapFinding,
    PortalSession,
    ProcedureCode,
    Provider,
    ProviderCodingSnapshot,
    ProviderBehaviorProfile,
    ProviderGroup,
    ProviderInteraction,
    Recommendation,
    Specialty,
    SupportCase,
    CPTCodeMaster,
    User,
)
from vigilant_platform.db.session import Base, async_session_factory, engine
from vigilant_platform.security.auth import hash_password


def _subtract_months(d: date, months: int) -> date:
    """Return a date in the same day-of-month band `months` before `d` (calendar months)."""
    y, m = d.year, d.month
    m -= months
    while m <= 0:
        m += 12
        y -= 1
    last = calendar.monthrange(y, m)[1]
    day = min(d.day, last)
    return date(y, m, day)


async def seed():
    settings = get_settings()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with async_session_factory() as db:
        existing = await db.scalar(select(func.count()).select_from(Provider))
        if existing and existing > 0:
            print("Seed skipped: providers already present.")
            await _ensure_audit_samples(db)
            await _dedupe_pending_coding_recommendations(db)
            await _ensure_network_demo_data(db)
            await db.commit()
            return

        await _seed_users(db, settings)
        await _seed_reference(db)
        await _seed_providers_and_claims(db)
        await _seed_digital(db)
        await _seed_features_and_recs(db)
        await _seed_alerts(db)
        await _seed_coding_engine(db)
        await _ensure_audit_samples(db)
        await db.commit()
    print("Seed complete.")


async def _seed_users(db: AsyncSession, settings):
    # Use domains accepted by EmailStr / email-validator (e.g. not .local — reserved for mDNS)
    exists = await db.execute(select(User).where(User.email == "admin@example.com"))
    if exists.scalar_one_or_none():
        return
    admin = User(
        id=uuid4(),
        email="admin@example.com",
        hashed_password=hash_password(settings.default_admin_password),
        role="admin",
    )
    analyst = User(
        id=uuid4(),
        email="analyst@example.com",
        hashed_password=hash_password("Analyst!ChangeMe2"),
        role="analyst",
    )
    db.add_all([admin, analyst])


async def _seed_reference(db: AsyncSession):
    sp = Specialty(id=uuid4(), code="CARDIO", name="Cardiology")
    pg = ProviderGroup(id=uuid4(), name="Heart Partners IPA", external_id="IPA-001")
    net = Network(id=uuid4(), name="Narrow Network A", product_line="Commercial PPO")
    fac = Facility(id=uuid4(), name="Metro General Hospital", place_of_service="21", region_code="US-WEST")
    db.add_all([sp, pg, net, fac])
    await db.flush()

    c = Contract(
        id=uuid4(),
        network_id=net.id,
        name="2025 Professional Agreement",
        effective_from=date(2025, 1, 1),
    )
    db.add(c)
    pol = PolicyDocument(
        id=uuid4(),
        title="Coding intensity monitoring policy",
        version="2025.1",
        body_text="Upcoding likelihood triggers peer review when z-score exceeds threshold.",
        effective_from=date(2025, 1, 1),
    )
    db.add(pol)
    b1 = Benchmark(
        id=uuid4(),
        metric_key="in_network_target_pct",
        segment="default",
        value=Decimal("0.92"),
        period_start=date(2025, 1, 1),
    )
    db.add(b1)
    for key, name, ch in [
        ("portal_claims", "Claims status", "portal"),
        ("api_eligibility", "Eligibility API", "api"),
        ("chatbot_pa", "Prior auth chatbot", "chatbot"),
    ]:
        db.add(DigitalFeature(id=uuid4(), key=key, name=name, channel=ch))

    db.add(
        DRG(
            id=UUID("cafe0004-0000-4000-8000-000000000001"),
            code="291",
            description="Heart failure with MCC",
        )
    )


async def _seed_providers_and_claims(db: AsyncSession):
    res = await db.execute(select(Specialty).where(Specialty.code == "CARDIO"))
    sp = res.scalar_one()
    res = await db.execute(select(ProviderGroup))
    pg = res.scalars().first()
    res = await db.execute(select(Network))
    net = res.scalars().first()
    res = await db.execute(select(Facility))
    fac = res.scalars().first()

    providers: list[Provider] = []
    for i, name in enumerate(
        [
            "Sarah Chen, MD",
            "James Morrison, MD",
            "Elena Vasquez, MD",
        ]
    ):
        p = Provider(
            id=uuid4(),
            npi=f"100000000{i:03d}",
            name=name,
            group_id=pg.id,
            specialty_id=sp.id,
            network_id=net.id,
            region_code="US-WEST",
        )
        providers.append(p)
    db.add_all(providers)
    await db.flush()

    procs: dict[str, ProcedureCode] = {}
    for code, desc in [
        ("99211", "Office/outpatient visit - minimal"),
        ("99212", "Office/outpatient visit - straightforward"),
        ("99213", "Office visit"),
        ("99214", "Office visit complex"),
        ("99215", "Office visit prolonged"),
        ("99221", "Initial hospital care"),
        ("92928", "PCI"),
    ]:
        pc = ProcedureCode(id=uuid4(), code=code, code_type="CPT", description=desc)
        db.add(pc)
        procs[code] = pc
    await db.flush()

    # Journey A: provider 0 has higher intensity vs peers — one claim per calendar month for drift charts
    # (fixed day spacing e.g. every 28 days can stack multiple claims in the same month and collapse bars).
    anchor = providers[0].id
    today = date.today()
    month_anchor = today.replace(day=min(today.day, 28))
    for m in range(12):
        svc = _subtract_months(month_anchor, m)
        wave = (m % 4) * 400
        allowed = Decimal("11800") + Decimal(str(m * 650)) + Decimal(str(wave))
        units = Decimal("10") if m % 5 == 0 else Decimal("12") if m < 7 else Decimal("16")
        cl = Claim(
            id=SEEDED_CARDIOLOGY_CLAIM_IDS[m],
            claim_number=f"PRO-2026-104821-{m + 1:02d}",
            provider_id=anchor,
            facility_id=fac.id,
            service_from=svc,
            claim_type="PROF",
            in_network=True,
            total_allowed=allowed,
            total_paid=allowed * Decimal("0.95"),
        )
        db.add(cl)
        db.add(
            ClaimLine(
                id=uuid4(),
                claim_id=cl.id,
                line_number=1,
                procedure_id=procs["99214"].id,
                units=units,
                allowed=allowed,
                paid=allowed * Decimal("0.95"),
            )
        )
    for p in providers[1:]:
        for m in range(6):
            svc = today - timedelta(days=30 * m)
            allowed = Decimal("9000")
            cl = Claim(
                id=uuid4(),
                claim_number=f"PRO-2026-{str(p.npi)[-6:]}-{m:02d}",
                provider_id=p.id,
                facility_id=fac.id,
                service_from=svc,
                claim_type="PROF",
                in_network=True,
                total_allowed=allowed,
                total_paid=allowed * Decimal("0.95"),
            )
            db.add(cl)
            db.add(
                ClaimLine(
                    id=uuid4(),
                    claim_id=cl.id,
                    line_number=1,
                    procedure_id=procs["99213"].id,
                    units=Decimal("10"),
                    allowed=allowed,
                    paid=allowed * Decimal("0.95"),
                )
            )

    # Modifier/POS shift, missing dx, institutional DRG, adjudication events
    drg_row = (
        await db.execute(select(DRG).where(DRG.code == "291").limit(1))
    ).scalar_one()
    claim_mod_pos_id = UUID("cafe0003-0000-4000-8000-000000000011")
    claim_missing_dx_id = UUID("cafe0003-0000-4000-8000-000000000012")
    claim_inst_drg_id = UUID("cafe0003-0000-4000-8000-000000000013")
    db.add(
        Claim(
            id=claim_mod_pos_id,
            claim_number="PRO-2026-104821-M01",
            provider_id=anchor,
            facility_id=fac.id,
            service_from=_subtract_months(month_anchor, 2),
            claim_type="PROF",
            in_network=True,
            total_allowed=Decimal("6200.00"),
            total_paid=Decimal("5890.00"),
            raw_metadata={"facility_place_of_service": "21"},
        )
    )
    db.add(
        ClaimLine(
            id=uuid4(),
            claim_id=claim_mod_pos_id,
            line_number=1,
            procedure_id=procs["99214"].id,
            units=Decimal("1"),
            modifiers=["25", "59"],
            place_of_service="11",
            diagnosis_ids=["I50.9"],
            allowed=Decimal("6200.00"),
            paid=Decimal("5890.00"),
        )
    )
    db.add(
        Claim(
            id=claim_missing_dx_id,
            claim_number="PRO-2026-104821-NX",
            provider_id=anchor,
            facility_id=fac.id,
            service_from=_subtract_months(month_anchor, 4),
            claim_type="PROF",
            in_network=True,
            total_allowed=Decimal("5100.00"),
            total_paid=Decimal("4800.00"),
        )
    )
    db.add(
        ClaimLine(
            id=uuid4(),
            claim_id=claim_missing_dx_id,
            line_number=1,
            procedure_id=procs["99214"].id,
            units=Decimal("1"),
            diagnosis_ids=[],
            allowed=Decimal("5100.00"),
            paid=Decimal("4800.00"),
        )
    )
    db.add(
        Claim(
            id=claim_inst_drg_id,
            claim_number="UB04-2026-551002-01",
            provider_id=anchor,
            facility_id=fac.id,
            service_from=_subtract_months(month_anchor, 6),
            claim_type="INST",
            in_network=True,
            total_allowed=Decimal("48000.00"),
            total_paid=Decimal("45000.00"),
            drg_id=drg_row.id,
        )
    )
    db.add(
        ClaimLine(
            id=uuid4(),
            claim_id=claim_inst_drg_id,
            line_number=1,
            procedure_id=procs["99221"].id,
            units=Decimal("1"),
            diagnosis_ids=["I50.9"],
            allowed=Decimal("48000.00"),
            paid=Decimal("45000.00"),
        )
    )
    now_ev = datetime.now(timezone.utc)
    for ev_type, reason, cid in [
        ("denied", "CO50", SEEDED_CARDIOLOGY_CLAIM_IDS[0]),
        ("pended", "CODING_REVIEW", SEEDED_CARDIOLOGY_CLAIM_IDS[1]),
        ("appealed", None, SEEDED_CARDIOLOGY_CLAIM_IDS[2]),
        ("denied", "CO97", claim_mod_pos_id),
    ]:
        db.add(
            ClaimAdjudicationEvent(
                id=uuid4(),
                claim_id=cid,
                event_type=ev_type,
                occurred_at=now_ev,
                reason_code=reason,
                payload={"seed": True, "category": "coding"},
            )
        )
    db.add(
        Denial(
            id=uuid4(),
            claim_id=claim_mod_pos_id,
            reason_code="CO97",
            amount=Decimal("1200.00"),
        )
    )

    # Encounters for network analytics — all providers, spread across months
    await _seed_network_encounters(db, providers, fac, today)

    for idx, p in enumerate(providers):
        mix_profiles = [
            {"IP": 0.2, "OP": 0.65, "ASC": 0.15},
            {"IP": 0.18, "OP": 0.62, "ASC": 0.20},
            {"IP": 0.22, "OP": 0.58, "ASC": 0.20},
        ]
        mix = mix_profiles[idx % len(mix_profiles)]
        inn_vals = [Decimal("0.78"), Decimal("0.88"), Decimal("0.95")]
        db.add(
            CostMetric(
                id=uuid4(),
                provider_id=p.id,
                period_start=today - timedelta(days=90),
                period_end=today,
                pmpm=Decimal("412.5") + Decimal(str(idx * 18)),
                per_encounter=Decimal("980") + Decimal(str(idx * 40)),
                in_network_pct=inn_vals[idx % len(inn_vals)],
                ip_op_ratio=Decimal("0.35") + Decimal(str(idx * 0.04)),
                site_of_care_mix=mix,
            )
        )


async def _seed_network_encounters(
    db: AsyncSession, providers: list[Provider], fac: Facility, today: date
) -> None:
    """Monthly encounter volume per provider for site-of-care mix and trends."""
    mix_profiles = [
        {"IP": 0.2, "OP": 0.65, "ASC": 0.15},
        {"IP": 0.18, "OP": 0.62, "ASC": 0.20},
        {"IP": 0.22, "OP": 0.58, "ASC": 0.20},
    ]
    for idx, p in enumerate(providers):
        profile = mix_profiles[idx % len(mix_profiles)]
        for m in range(12):
            enc_date = _subtract_months(today.replace(day=min(15, today.day)), m)
            for soc, weight in profile.items():
                count = max(1, round(weight * 12))
                for _ in range(count):
                    db.add(
                        Encounter(
                            id=uuid4(),
                            provider_id=p.id,
                            facility_id=fac.id,
                            encounter_date=enc_date,
                            site_of_care=soc,
                        )
                    )


async def _ensure_network_demo_data(db: AsyncSession) -> None:
    """Backfill encounters + cost metrics when DB was seeded before network demo data existed."""
    providers = (await db.execute(select(Provider).order_by(Provider.name))).scalars().all()
    if not providers:
        return
    fac = (await db.execute(select(Facility).limit(1))).scalars().first()
    if not fac:
        return
    today = date.today()
    need_encounters = False
    for p in providers:
        cnt = await db.scalar(
            select(func.count())
            .select_from(Encounter)
            .where(
                Encounter.provider_id == p.id,
                Encounter.encounter_date >= today - timedelta(days=365),
            )
        )
        if int(cnt or 0) < 12:
            need_encounters = True
            break
    if need_encounters:
        await _seed_network_encounters(db, providers, fac, today)
        print("Network demo: backfilled site-of-care encounters.")

    for idx, p in enumerate(providers):
        has_cost = await db.scalar(
            select(func.count()).select_from(CostMetric).where(CostMetric.provider_id == p.id)
        )
        if int(has_cost or 0) > 0:
            continue
        mix_profiles = [
            {"IP": 0.2, "OP": 0.65, "ASC": 0.15},
            {"IP": 0.18, "OP": 0.62, "ASC": 0.20},
            {"IP": 0.22, "OP": 0.58, "ASC": 0.20},
        ]
        mix = mix_profiles[idx % len(mix_profiles)]
        db.add(
            CostMetric(
                id=uuid4(),
                provider_id=p.id,
                period_start=today - timedelta(days=90),
                period_end=today,
                pmpm=Decimal("412.5") + Decimal(str(idx * 18)),
                per_encounter=Decimal("980") + Decimal(str(idx * 40)),
                in_network_pct=Decimal("0.78") + Decimal(str(idx * 0.07)),
                ip_op_ratio=Decimal("0.35") + Decimal(str(idx * 0.04)),
                site_of_care_mix=mix,
            )
        )
        print(f"Network demo: added cost metrics for {p.name}.")


async def _seed_digital(db: AsyncSession):
    res = await db.execute(select(Provider))
    p = (await db.execute(select(Provider).limit(1))).scalars().first()
    if not p:
        return
    now = datetime.now(timezone.utc)
    for i in range(25):
        db.add(
            ProviderInteraction(
                id=uuid4(),
                provider_id=p.id,
                channel="phone",
                reason="claim status",
                duration_sec=420,
                created_at=now - timedelta(days=i),
                resolved_digital=False,
            )
        )
    for i in range(4):
        db.add(
            PortalSession(
                id=uuid4(),
                provider_id=p.id,
                started_at=now - timedelta(days=i * 3),
                features_used=["portal_claims"],
            )
        )
    for i in range(6):
        db.add(
            APITransaction(
                id=uuid4(),
                provider_id=p.id,
                endpoint="/v1/eligibility",
                occurred_at=now - timedelta(days=i),
                status_code=200,
            )
        )
    db.add(
        SupportCase(
            id=uuid4(),
            provider_id=p.id,
            category="billing",
            opened_at=now - timedelta(days=2),
        )
    )


async def _seed_features_and_recs(db: AsyncSession):
    res = await db.execute(select(Provider))
    providers = res.scalars().all()
    for i, pr in enumerate(providers):
        db.add(
            FeatureSnapshot(
                id=uuid4(),
                entity_type="provider",
                entity_id=pr.id,
                window_end=date.today(),
                features={
                    "cost_pmpm": 400 + i * 15,
                    "coding_intensity": 1.1 + i * 0.05,
                    "digital_propensity": 0.35 + i * 0.02,
                    "quality_score": 0.88,
                },
            )
        )
    p0 = providers[0]
    rec = Recommendation(
        id=uuid4(),
        title="Renegotiate site-of-care steerage for high OP volume",
        narrative="Site-of-care mix deviates from benchmark network; steerage opportunity.",
        rec_type="network_steerage",
        provider_id=p0.id,
        priority_score=Decimal("88.5"),
        confidence=Decimal("0.82"),
        urgency="high",
        owner_team="network_management",
        estimated_impact_usd=Decimal("240000"),
        impacted_metrics={"benchmark_gap_pct": -14.2},
        evidence_ids=[],
        agent_trace={"agents": ["network_mix_analysis_agent"]},
        human_review_required=True,
        status="pending",
        created_at=datetime.now(timezone.utc),
    )
    db.add(rec)
    tr = Recommendation(
        id=uuid4(),
        title="Digital enablement: claims status self-service",
        narrative="High manual claim inquiries vs low portal feature usage.",
        rec_type="digital_deflection",
        provider_id=p0.id,
        priority_score=Decimal("72.0"),
        confidence=Decimal("0.74"),
        urgency="medium",
        owner_team="provider_experience",
        estimated_impact_usd=Decimal("85000"),
        impacted_metrics={"friction_score": 0.71},
        evidence_ids=[],
        agent_trace={"agents": ["digital_adoption_analysis_agent"]},
        human_review_required=False,
        status="pending",
        created_at=datetime.now(timezone.utc),
    )
    db.add(tr)
    # Flush so recommendations are persisted before intervention FK (autoflush order is not guaranteed).
    await db.flush()
    iv = Intervention(
        id=uuid4(),
        recommendation_id=tr.id,
        title="Portal claims training cohort",
        status="active",
        started_at=datetime.now(timezone.utc),
        baseline={"manual_tickets": 25, "portal_sessions": 4},
    )
    db.add(iv)


async def _seed_coding_engine(db: AsyncSession):
    """Sample data for coding intensity engine — analyses, peer cells, policy gaps, outcomes."""
    p0 = (await db.execute(select(Provider).limit(1))).scalars().first()
    if not p0:
        return
    cl = (
        await db.execute(
            select(Claim).where(Claim.provider_id == p0.id).order_by(Claim.claim_number).limit(1)
        )
    ).scalars().first()
    if not cl:
        return
    now = datetime.now(timezone.utc)
    today = date.today()

    seeded_analysis_id = UUID("cafe0005-0000-4000-8000-000000000001")
    v2_scores = {
        "claim_coding_intensity_score": 68.0,
        "provider_coding_intensity_score": 62.0,
        "reimbursement_inflation_score": 55.0,
        "peer_deviation_score": 48.0,
        "anomaly_confidence_score": 52.0,
        "financial_impact_score": 61.0,
        "severity_score": 66.0,
        "peer_z_score": 2.15,
        "pattern_vs_oneoff": "repeated",
        "root_cause_hypotheses": [
            "possible_units_inflation_or_unbundling",
            "rcm_modifier_or_edit_behavior",
            "documentation_gap_or_incomplete_dx",
            "peer_abnormal_coding_intensity",
            "repeated_escalation_to_higher_em_levels",
            "policy_gap_or_payer_edit_denials",
            "ehr_template_or_copy_forward_pattern",
        ],
    }
    db.add(
        ClaimAnomalyAnalysis(
            id=seeded_analysis_id,
            claim_id=cl.id,
            provider_id=p0.id,
            analyzed_at=now,
            claim_suspicion_score=Decimal("66.0000"),
            rule_hits={
                "modifier_anomalies": [{"line": 1, "rule": "modifier_high_allowed"}],
                "units_anomalies": [{"line": 1, "rule": "em_units_gt1", "severity": "high"}],
                "dx_proc": [],
                "pos_shift": [],
                "code_inflation": [{"line": 1, "rule": "em_allowed_high_for_level"}],
                "drg_institutional": [],
                "reimbursement_without_utilization_lift": [],
                "documentation_mismatch_pattern": [],
            },
            line_evaluations=[
                {
                    "line_number": 1,
                    "procedure_code": "99214",
                    "flags": ["em_units_gt1"],
                    "line_score": 72.0,
                }
            ],
            statistical_scores=v2_scores,
            analysis_version="v2",
        )
    )
    # Additional analyses so claim inspector has variety without re-running the pipeline
    db.add(
        ClaimAnomalyAnalysis(
            id=UUID("cafe0005-0000-4000-8000-000000000002"),
            claim_id=SEEDED_CARDIOLOGY_CLAIM_IDS[1],
            provider_id=p0.id,
            analyzed_at=now,
            claim_suspicion_score=Decimal("54.0000"),
            rule_hits={
                "modifier_anomalies": [],
                "units_anomalies": [],
                "dx_proc": [{"line": 1, "rule": "dx_proc_consistency_review"}],
                "pos_shift": [],
                "code_inflation": [],
                "drg_institutional": [],
                "reimbursement_without_utilization_lift": [],
                "documentation_mismatch_pattern": [{"line": 1, "rule": "weak_dx_linkage"}],
            },
            line_evaluations=[
                {
                    "line_number": 1,
                    "procedure_code": "99214",
                    "flags": ["dx_review"],
                    "line_score": 58.0,
                }
            ],
            statistical_scores={
                "claim_coding_intensity_score": 55.0,
                "severity_score": 52.0,
                "financial_impact_score": 44.0,
                "peer_deviation_score": 38.0,
                "anomaly_confidence_score": 48.0,
                "root_cause_hypotheses": [
                    "documentation_gap_or_incomplete_dx",
                    "ehr_template_or_copy_forward_pattern",
                ],
            },
            analysis_version="v2",
        )
    )
    db.add(
        ClaimAnomalyAnalysis(
            id=UUID("cafe0005-0000-4000-8000-000000000003"),
            claim_id=SEEDED_CARDIOLOGY_CLAIM_IDS[2],
            provider_id=p0.id,
            analyzed_at=now,
            claim_suspicion_score=Decimal("71.5000"),
            rule_hits={
                "modifier_anomalies": [{"line": 1, "rule": "modifier_unbundling_risk"}],
                "units_anomalies": [],
                "dx_proc": [],
                "pos_shift": [{"line": 1, "rule": "pos_vs_facility_mismatch"}],
                "code_inflation": [{"line": 1, "rule": "em_level_vs_peer_band"}],
                "drg_institutional": [],
                "reimbursement_without_utilization_lift": [],
                "documentation_mismatch_pattern": [],
            },
            line_evaluations=[
                {
                    "line_number": 1,
                    "procedure_code": "99214",
                    "flags": ["pos_shift", "code_inflation"],
                    "line_score": 76.0,
                }
            ],
            statistical_scores={
                "claim_coding_intensity_score": 72.0,
                "severity_score": 70.0,
                "financial_impact_score": 68.0,
                "peer_deviation_score": 61.0,
                "anomaly_confidence_score": 64.0,
                "root_cause_hypotheses": [
                    "possible_units_inflation_or_unbundling",
                    "rcm_modifier_or_edit_behavior",
                    "repeated_escalation_to_higher_em_levels",
                ],
            },
            analysis_version="v2",
        )
    )
    db.add(
        ProviderBehaviorProfile(
            id=uuid4(),
            provider_id=p0.id,
            period_start=today - timedelta(days=90),
            period_end=today,
            coding_mix={
                "procedure_shares": {"99214": 0.38, "99213": 0.28, "99215": 0.12, "99221": 0.08},
                "high_value_code_frequency": {"99215": 0.12, "99214": 0.38},
            },
            denial_count=4,
            pend_count=2,
            appeal_count=2,
            overturn_count=0,
            reimbursement_trend={
                "current_allowed": "84000",
                "prior_allowed": "72000",
                "claims_in_window": 18,
                "reimbursement_per_claim_avg": 5200.0,
                "encounters_in_window": 3,
                "reimbursement_per_encounter_proxy": 28000.0,
                "member_months_pmpm_proxy": "412.5",
            },
            drift_flags={
                "intensity_z_vs_peers": 2.3,
                "flag": "intensity_outside_peer_band",
                "operational_system_events": [
                    {
                        "occurred_on": str(today.replace(day=1)),
                        "label": "Fee schedule & E/M weight refresh (benefit ops)",
                        "impact": "monitor_intensity_shift",
                    },
                ],
            },
            scores={"peer_z_score": 2.3, "coding_intensity_proxy": 900.0},
        )
    )
    seg = f"{p0.specialty_id}|{p0.region_code or 'any'}|{p0.network_id}"
    db.add(
        PeerBenchmarkCell(
            id=uuid4(),
            segment_key=seg,
            metric_key="coding_intensity_proxy",
            p50=Decimal("120.0"),
            p90=Decimal("210.0"),
            p95=Decimal("245.0"),
            mean=Decimal("135.0"),
            std=Decimal("40.0"),
            sample_size=42,
            period_end=today,
        )
    )
    db.add(
        PolicyGapFinding(
            id=uuid4(),
            scenario_signature="CO50|PROF|na",
            occurrence_count=5,
            affected_claim_count=4,
            policy_gap_score=Decimal("68.0000"),
            recommendation="Add prepay edit for CO50 with 99214 + modifier 25 in cardiology.",
            business_rationale="Repeated CO50 denials suggest unclear bundling policy.",
            status="open",
            evidence={"reason_code": "CO50"},
            updated_at=now,
        )
    )
    db.add(
        Denial(
            id=uuid4(),
            claim_id=cl.id,
            reason_code="CO50",
            amount=Decimal("450.00"),
        )
    )
    coding_rec = Recommendation(
        id=uuid4(),
        title="Peer-normalized coding intensity review",
        narrative="Peer-normalized coding intensity review for elevated E/M and modifier pattern.",
        rec_type="coding_provider_outreach",
        provider_id=p0.id,
        priority_score=Decimal("77.0"),
        confidence=Decimal("0.81"),
        urgency="medium",
        owner_team="provider_relations",
        estimated_impact_usd=Decimal("120000"),
        impacted_metrics={"intervention_priority_score": 72.0},
        evidence_ids=[str(seeded_analysis_id)],
        agent_trace={"pipeline": "coding_intelligence"},
        human_review_required=True,
        status="pending",
        created_at=now,
    )
    db.add(coding_rec)
    await db.flush()

    admin = (await db.execute(select(User).where(User.email == "admin@example.com"))).scalar_one_or_none()
    seeded_investigation_id = UUID("cafe0006-0000-4000-8000-000000000001")
    db.add(
        CodingInvestigationCase(
            id=seeded_investigation_id,
            claim_id=cl.id,
            provider_id=p0.id,
            anomaly_analysis_id=seeded_analysis_id,
            title=f"E/M units + modifier pattern ({cl.claim_number})",
            status="in_progress",
            reviewer_notes=(
                "Repeated high-level E/M with >1 unit; modifier 25 present. "
                "Compare against documentation for MDM and time."
            ),
            outcome="inconclusive",
            linked_actions=[
                {
                    "action": "targeted_audit",
                    "status": "queued",
                    "owner_team": "coding_integrity",
                    "note": "Sample 10 charts for same period",
                },
                {
                    "action": "provider_outreach",
                    "status": "planned",
                    "owner_team": "provider_relations",
                },
                {
                    "action": "coding_education",
                    "status": "optional",
                    "topic": "E/M 2021 guidelines & unbundling",
                },
            ],
            opened_by_user_id=admin.id if admin else None,
            opened_at=now,
            updated_at=now,
        )
    )
    extra_coding_actions = [
        (
            "coding_monitor",
            "Monitor: E/M intensity vs peer segment after fee schedule refresh",
            "coding_integrity",
        ),
        (
            "coding_education",
            "Coding education: E/M level selection and modifier 25 appropriateness",
            "clinical_coding",
        ),
        (
            "coding_targeted_audit",
            "Targeted audit: sample claims with em_multiples_units + modifier bundle",
            "audit",
        ),
        (
            "coding_prepay_review",
            "Prepay review: route high-severity E/M with multiple units",
            "claims_ops",
        ),
        (
            "coding_policy_review",
            "Policy review: bundling rules for E/M + procedures in cardiology",
            "policy",
        ),
        (
            "coding_siu_escalation",
            "SIU / program integrity: sustained reimbursement lift without utilization lift",
            "siu",
        ),
    ]
    for rec_type, title, team in extra_coding_actions:
        db.add(
            Recommendation(
                id=uuid4(),
                title=title,
                narrative=f"Deterministic next-best action ({rec_type}) from coding rules engine.",
                rec_type=rec_type,
                provider_id=p0.id,
                priority_score=Decimal("70.0"),
                confidence=Decimal("0.78"),
                urgency="medium",
                owner_team=team,
                estimated_impact_usd=Decimal("45000"),
                impacted_metrics={"seed_reference": True, "analysis_id": str(seeded_analysis_id)},
                evidence_ids=[str(seeded_analysis_id)],
                agent_trace={"pipeline": "seed_data", "deterministic": True},
                human_review_required=rec_type in ("coding_prepay_review", "coding_siu_escalation"),
                status="pending",
                created_at=now,
            )
        )
    rec = coding_rec
    if rec and admin:
        db.add(
            HITLReview(
                id=uuid4(),
                recommendation_id=rec.id,
                reviewer_id=admin.id,
                decision="approve",
                decided_at=now,
                annotation="Approved for coding integrity queue",
            )
        )
    iv = (await db.execute(select(Intervention).limit(1))).scalars().first()
    if iv:
        db.add(
            ActionOutcomeSnapshot(
                id=uuid4(),
                intervention_id=iv.id,
                recommendation_id=iv.recommendation_id,
                provider_id=p0.id,
                measured_at=now,
                denial_rate=Decimal("0.042"),
                coding_intensity_proxy=Decimal("182.5"),
                reimbursement_total=Decimal("91000"),
                behavior_drift_score=Decimal("15.2"),
                metrics={"coding_intensity_score": 58.0},
            )
        )

    # Coding Intensity Shift Workbench seed: CPT master + provider year-over-year snapshots.
    cpt_cfg = [
        ("99211", "Office/outpatient visit - minimal", "Evaluation & Management", "99211-99215", Decimal("1")),
        ("99212", "Office/outpatient visit - straightforward", "Evaluation & Management", "99211-99215", Decimal("2")),
        ("99213", "Office/outpatient visit - low complexity", "Evaluation & Management", "99211-99215", Decimal("3")),
        ("99214", "Office/outpatient visit - moderate complexity", "Evaluation & Management", "99211-99215", Decimal("4")),
        ("99215", "Office/outpatient visit - high complexity", "Evaluation & Management", "99211-99215", Decimal("5")),
    ]
    for code, desc, category, proc_range, weight in cpt_cfg:
        db.add(
            CPTCodeMaster(
                id=uuid4(),
                cpt_code=code,
                description=desc,
                category=category,
                procedure_range=proc_range,
                weight=weight,
            )
        )

    year1 = {"99211": 100, "99212": 100, "99213": 100, "99214": 50, "99215": 100}
    year2 = {"99211": 75, "99212": 100, "99213": 100, "99214": 75, "99215": 100}
    for code, freq in year1.items():
        w = dict((c, wt) for c, _, _, _, wt in cpt_cfg)[code]
        db.add(
            ProviderCodingSnapshot(
                id=uuid4(),
                provider_id=p0.id,
                cpt_code=code,
                snapshot_year=2024,
                frequency=freq,
                paid_amount=Decimal(str(freq * int(w) * 120)),
                denied_amount=Decimal(str(freq * 8)),
                weight=w,
                claim_icn=f"ICN-{code}-2024",
            )
        )
    for code, freq in year2.items():
        w = dict((c, wt) for c, _, _, _, wt in cpt_cfg)[code]
        db.add(
            ProviderCodingSnapshot(
                id=uuid4(),
                provider_id=p0.id,
                cpt_code=code,
                snapshot_year=2025,
                frequency=freq,
                paid_amount=Decimal(str(freq * int(w) * 130)),
                denied_amount=Decimal(str(freq * 9)),
                weight=w,
                claim_icn=f"ICN-{code}-2025",
            )
        )

    # Peer snapshots for distribution/deviation baseline.
    peers = (
        await db.execute(select(Provider).where(Provider.id != p0.id).limit(2))
    ).scalars().all()
    for peer in peers:
        for code, _, _, _, weight in cpt_cfg:
            db.add(
                ProviderCodingSnapshot(
                    id=uuid4(),
                    provider_id=peer.id,
                    cpt_code=code,
                    snapshot_year=2025,
                    frequency=95,
                    paid_amount=Decimal(str(95 * int(weight) * 118)),
                    denied_amount=Decimal("620"),
                    weight=weight,
                    claim_icn=f"ICN-{code}-{str(peer.id)[:6]}",
                )
            )

    db.add(
        CodingIntensityAnalysis(
            id=uuid4(),
            provider_id=p0.id,
            baseline_score=Decimal("288.89"),
            comparison_score=Decimal("305.56"),
            shift=Decimal("5.77"),
            peer_deviation=Decimal("8.10"),
            severity="medium",
            financial_exposure=Decimal("9500.00"),
            explanation={
                "plain_english": (
                    "Evaluation & Management coding mix shifted upward from 2024 to 2025, "
                    "with frequency movement from CPT 99211 to 99214."
                ),
                "expected_results": {"year1": 288.89, "year2": 305.56, "shift_pct": 5.77},
            },
            procedure_range="99211-99215",
            baseline_year=2024,
            comparison_year=2025,
            created_at=now,
        )
    )
    db.add(
        CodingIntensityInvestigationCase(
            id=uuid4(),
            provider_id=p0.id,
            severity="medium",
            exposure=Decimal("9500.00"),
            summary="Coding intensity shift investigation from CPT 99211 to 99214.",
            status="open",
            assignee="Program Integrity",
            comments=[{"author": "seed", "comment": "Review Claim ICN sample for documentation support."}],
            hitl_history=[{"action": "case_created", "actor": "seed", "notes": "Post-pay analytics only."}],
            created_at=now,
            updated_at=now,
        )
    )


async def _dedupe_pending_coding_recommendations(db: AsyncSession) -> None:
    from vigilant_platform.services.coding_action_trigger_service import dedupe_pending_coding_actions

    removed = await dedupe_pending_coding_actions(db)
    if removed:
        print(f"Deduped {removed} duplicate pending coding recommendations.")


async def _ensure_audit_samples(db: AsyncSession) -> None:
    """Idempotent sample audit rows so the Audit trail page is non-empty in demos."""
    count = await db.scalar(select(func.count()).select_from(AuditRecord))
    if count and count > 0:
        return
    admin = (await db.execute(select(User).where(User.email == "admin@example.com"))).scalar_one_or_none()
    now = datetime.now(timezone.utc)
    samples = [
        ("seed.bootstrap", "platform", "seed", {"note": "Initial audit trail sample"}),
        ("recommendation.queue", "recommendation", "demo-rec-1", {"status": "pending"}),
        ("coding_intensity.analyze", "provider", "demo-provider", {"shift_pct": 5.77}),
    ]
    for action, resource_type, resource_id, payload in samples:
        db.add(
            AuditRecord(
                id=uuid4(),
                actor_id=admin.id if admin else None,
                action=action,
                resource_type=resource_type,
                resource_id=resource_id,
                payload=payload,
                created_at=now,
            )
        )


async def _seed_alerts(db: AsyncSession):
    p = (await db.execute(select(Provider).limit(1))).scalars().first()
    if not p:
        return
    db.add(
        Alert(
            id=uuid4(),
            severity="high",
            title="Coding intensity z-score breach",
            body="Peer-normalized intensity exceeded threshold.",
            provider_id=p.id,
            created_at=datetime.now(timezone.utc),
            status="open",
        )
    )


if __name__ == "__main__":
    asyncio.run(seed())
