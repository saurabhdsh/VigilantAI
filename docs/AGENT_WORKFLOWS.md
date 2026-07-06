# Agent workflows (Mermaid)

## Coding anomaly DAG (implemented)

```mermaid
flowchart TD
  A[coding_intensity_analysis_agent] --> B[root_cause_analysis_agent]
  B --> C[cost_impact_estimation_agent]
  C --> D[compliance_guardrail_agent]
  D --> E[explanation_traceability_agent]
```

State keys: `provider_id`, `window_end`, `coding`, `rca`, `impact`, `explain`, `evidence_ids`.

## Extension points

- Swap `WorkflowRunner` internals for LangGraph/Temporal while keeping `AgentRun` persistence.  
- Add planner agent that emits DAG JSON from natural-language investigation goals.  
