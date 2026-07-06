# Application services

- `ingestion_service.py` — claims batch intake, lineage edges, event publish.  
- `recommendation_service.py` — prioritized NBA creation with evidence linkage.  
- `knowledge_service.py` — policy/benchmark retrieval (extend with vector store).  
- `audit_service.py` — immutable audit records.  
- `copilot_service.py` — governed Q&A; optional OpenAI for narrative only.  

These map to logical microservices (`ingestion-service`, `recommendation-service`, etc.) for future extraction.
