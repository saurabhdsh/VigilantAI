# Agent orchestration

- `registry.py` — plug-in registry (`register` decorator).  
- `orchestrator.py` — `WorkflowRunner` executes DAG steps with shared state and `AgentRun` persistence.  
- `implementations.py` — concrete agents for coding, RCA, cost impact, compliance, network, digital, explanation.  

Additional agents from the architecture (schema mapping, DQ, policy RAG-heavy nodes) should be added here with real tool hooks into ingestion and knowledge services.
