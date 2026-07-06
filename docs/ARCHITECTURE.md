# TCS Vigilant AI — Architecture

Enterprise agentic platform for **Provider Behavior Tracking & Insights**: ingestion, analytics, multi-agent reasoning, governance, and closed-loop outcomes.

## High-Level Layers

```mermaid
flowchart TB
  subgraph L1[Layer 1 - Data Source]
    Claims[Claims]
    Encounters[Encounters]
    Remit[835 / Remittance]
    Portal[Portal / API Logs]
    Support[Contact Center]
    Master[Provider Master]
    Contracts[Contracts / Rates]
    Policy[Policy Documents]
  end

  subgraph L2[Layer 2 - Data Engineering]
    Raw[Raw Zone]
    Curated[Curated Zone]
    Features[Feature Zone]
    Serving[Serving Zone]
    Lineage[Audit / Lineage]
  end

  subgraph L3[Layer 3 - Analytical Intelligence]
    Rules[Rules Engine]
    Stats[Statistics / TS]
    ML[ML / Anomaly / Cluster]
    Graph[Graph Insights]
    LLM[LLM - Narrative / RAG only]
  end

  subgraph L4[Layer 4 - Agent Orchestration]
    Registry[Agent Registry]
    Planner[Planner / DAG]
    Router[Router]
    State[State Store]
    Tools[Tool Layer]
    HITL[HITL Checkpoints]
  end

  subgraph L5[Layer 5 - Knowledge Fabric]
    Structured[Structured KB]
    Vector[Vector Store]
    GraphKB[Relationship / Policy Graph]
    Version[Policy Versioning]
  end

  subgraph L6[Layer 6 - Decisioning & Action]
    Alerts[Alerts]
    Recs[Recommendations]
    Queues[Work Queues]
    Notify[Notifications]
  end

  subgraph L7[Layer 7 - Outcome & Feedback]
    Actions[Action Tracking]
    Feedback[Feedback / FP-FN]
    Drift[Drift Monitoring]
  end

  L1 --> L2 --> L3
  L3 --> L4
  L5 --> L4
  L4 --> L6 --> L7
  L7 -.-> L5
```

## Service Boundaries (Modular Deployment)

| Logical service | Responsibility |
|-----------------|----------------|
| `ingestion-service` | Batch + streaming intake, validation, dedupe |
| `schema-mapping-service` | Source-to-canonical mapping |
| `feature-engineering-service` | Aggregations, windows, identity resolution |
| `provider-identity-service` | Provider entity resolution |
| `coding-intensity-service` | Step 1 analytics |
| `network-analytics-service` | Step 2 analytics |
| `digital-deflection-service` | Step 3 analytics |
| `transformation-analytics-service` | Step 4 analytics |
| `agent-orchestrator-service` | DAG, state, tools, traces |
| `knowledge-service` | Policies, benchmarks, RAG APIs |
| `recommendation-service` | Scoring, prioritization, NBAs |
| `action-tracking-service` | Interventions, outcomes |
| `outcome-measurement-service` | KPIs, effectiveness |
| `auth-service` | JWT, RBAC |
| `audit-service` | Immutable audit + lineage |
| `notification-service` | Events → channels |
| `admin-config-service` | Thresholds, tenants, feature flags |

**Implementation:** Delivered as **one API process** with **namespaced routers** and **shared packages** for local dev; each router maps 1:1 to a service boundary for future extraction behind an API gateway.

## Event Flow (Abstract Bus)

```mermaid
flowchart LR
  Producers[Ingestion / API] --> TopicClaims[claims.ingested]
  TopicClaims --> FE[Feature Worker]
  FE --> TopicFeatures[features.refreshed]
  TopicFeatures --> Analytics[Analytics Jobs]
  Analytics --> TopicAnomaly[anomaly.detected]
  TopicAnomaly --> Orch[Agent Orchestrator]
  Orch --> TopicRec[recommendation.created]
  TopicRec --> Notify[Notification Service]
```

Default implementation: **Redis Streams** (replaceable with Kafka/Event Hubs/Kinesis via adapter interface).

## Agent Groups

1. **Ingestion & Understanding:** Data Intake, Schema Mapping, DQ, Semantic Normalization, Terminology Alignment  
2. **Insight Generation:** Coding Intensity, Reimbursement Variance, Provider Comparison, Network Mix, Site of Care, Digital Adoption, Friction, Outlier, Clustering, Trend/YOY  
3. **Reasoning & Decision:** RCA, Causal Correlation, Hypothesis, Cost Impact, Risk Prioritization, Recommendation, Intervention Planning  
4. **Governance & Action:** Compliance Guardrail, Explanation/Traceability, HITL Review, Workflow Routing, Notification, Action Tracking, Outcome Measurement  
5. **Knowledge & Learning:** Policy, Contract/Benchmark, Historical Intervention, Feedback Assimilation, Continuous Improvement  

## Sequence: Journey A (Coding Intensity Anomaly)

See `docs/SEQUENCES.md`.

## Security & Governance

- RBAC on all mutating endpoints  
- Audit log for reads of sensitive aggregates (configurable)  
- PHI-aware field classification; masking in API responses for non-production roles  
- Agent outputs store **evidence artifact IDs**, not free-floating LLM claims  
- LLM used for narrative synthesis only; numeric impact from deterministic engines  

## Observability

- Structured logging (JSON)  
- Correlation IDs: `trace_id`, `agent_run_id`, `recommendation_id`  
- Health: `/health`, `/ready`  
