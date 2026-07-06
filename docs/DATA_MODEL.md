# Domain Model (Logical)

```mermaid
erDiagram
  PROVIDER ||--o{ CLAIM : submits
  PROVIDER }o--|| PROVIDER_GROUP : member
  PROVIDER }o--|| SPECIALTY : classified
  FACILITY ||--o{ CLAIM : site
  NETWORK ||--o{ PROVIDER : contracts
  CONTRACT ||--o{ RATE_SCHEDULE : contains
  CLAIM ||--|{ CLAIM_LINE : lines
  CLAIM_LINE }o--|| PROCEDURE_CODE : uses
  CLAIM_LINE }o--o{ DIAGNOSIS_CODE : links
  ENCOUNTER ||--o{ CLAIM : generates
  APPEAL }o--|| CLAIM : relates
  DENIAL }o--|| CLAIM : relates
  PRIOR_AUTH }o--|| PROVIDER : for
  PROVIDER_INTERACTION }o--|| PROVIDER : with
  PORTAL_SESSION }o--|| PROVIDER : by
  API_TRANSACTION }o--|| PROVIDER : by
  SUPPORT_CASE }o--|| PROVIDER : about
  INTERVENTION }o--o{ RECOMMENDATION : executes
  RECOMMENDATION }o--|| ALERT : may_raise
  INVESTIGATION }o--o{ EVIDENCE_ARTIFACT : uses
  AGENT_RUN }o--o{ EVIDENCE_ARTIFACT : produces
  FEEDBACK_RECORD }o--|| RECOMMENDATION : on
  AUDIT_RECORD }o--|| ENTITY : targets
```

Temporal versioning: `Contract`, `RateSchedule`, `PeerGroup`, and `Benchmark` include `effective_from` / `effective_to` where applicable.

## PHI Classification

Fields tagged in ORM metadata for masking in non-clinical roles (`member_id`, `subscriber_id`, free-text notes).
