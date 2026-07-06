# End-to-End Journeys — Sequence Flows

## Journey A: Coding Intensity Anomaly

```mermaid
sequenceDiagram
  participant Src as Data Source
  participant Ing as Ingestion
  participant Bus as Event Bus
  participant FE as Feature Engine
  participant CI as Coding Intensity Svc
  participant Peer as Peer Analytics
  participant Orch as Agent Orchestrator
  participant RCA as RCA Agent
  participant Rec as Recommendation Svc
  participant HITL as HITL / Reviewer
  participant Act as Action Tracking

  Src->>Ing: Claims batch / stream
  Ing->>Bus: claims.ingested (idempotent)
  Bus->>FE: consume
  FE->>Bus: features.refreshed
  Bus->>CI: trigger windowed recompute
  CI->>Peer: peer z-score / variance
  Peer->>Bus: anomaly.detected
  Bus->>Orch: start investigation DAG
  Orch->>RCA: hypotheses + evidence retrieval
  RCA->>Rec: structured finding + impact estimate
  Rec->>Bus: recommendation.created
  HITL->>Rec: approve investigation
  Rec->>Act: assign action / case
  Act->>Bus: outcome.recorded (later)
```

## Journey B: Network Optimization

```mermaid
sequenceDiagram
  participant Net as Network Analytics
  participant Bench as Benchmark KB
  participant Orch as Orchestrator
  participant Impact as Cost Impact Agent
  participant Rec as Recommendation
  participant HITL as HITL

  Net->>Bench: retrieve peer & contract context
  Net->>Orch: high site-of-care variance signal
  Orch->>Impact: estimate steerage / reprice delta
  Impact->>Rec: prioritized NBA with evidence
  Rec->>HITL: mandatory review if high risk
```

## Journey C: Digital Deflection

```mermaid
sequenceDiagram
  participant Dig as Digital Analytics
  participant Friction as Friction Agent
  participant Rec as Recommendation
  participant Out as Outcome Measurement

  Dig->>Friction: segment adoption vs contacts
  Friction->>Rec: deflection playbook + intervention
  Rec->>Out: baseline metrics snapshot
  Out->>Out: post-intervention adoption delta
```

## Journey D: Transformation

```mermaid
sequenceDiagram
  participant Trans as Transformation Analytics
  participant Cluster as Clustering / Outlier
  participant Orch as Orchestrator
  participant Synth as LLM Synthesis (governed)
  participant Rec as Recommendation

  Trans->>Cluster: multi-feature matrix
  Cluster->>Orch: segment opportunity signal
  Orch->>Synth: evidence-bound narrative (RAG)
  Synth->>Rec: strategic initiative package
```
