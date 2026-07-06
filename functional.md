Enhance the existing TCS Vigilant AI platform to support real operational functionality for provider coding behavior analysis and policy actioning.

Build a production-grade “Coding Intensity Shift and Upcoding Detection Engine” inside Vigilant AI.

Primary use case:
A provider submits claims. The payer rejects, pends, or flags some claims due to suspected upcoding or reimbursement inflation. The system must detect whether this is an isolated issue or part of a broader provider behavior pattern, explain the drivers, compare against peers, estimate financial impact, and recommend actions such as monitoring, outreach, policy change, audit, prepay edit enhancement, or program integrity escalation.

Add the following functional capabilities:

1. Claim-level anomaly detection
- Evaluate incoming claims and claim lines for suspicious coding intensity
- Detect code level inflation, modifier anomalies, units anomalies, diagnosis-procedure inconsistency, and place-of-service reimbursement shifts
- Generate claim-level and provider-level suspicion scores

2. Provider behavior pattern engine
- Build longitudinal provider behavior profiles
- Track coding mix over time
- Track denials, pends, appeals, overturns, reimbursement changes, and policy-triggered events
- Detect repeated patterns and behavior drift

3. Peer comparison and benchmarking
- Compare provider behavior with relevant peer groups by specialty, geography, facility type, network, and payer product
- Show whether behavior is outside expected peer distribution

4. Root cause reasoning
- Determine likely causes such as possible upcoding, documentation mismatch, coding education issue, EHR/RCM system influence, contract exploitation, legitimate case complexity, or policy gap
- Support evidence-backed reasoning with traceability

5. Policy gap detection
- Identify repeated rejected or missed scenarios indicating policy or prepay/postpay edit gaps
- Recommend policy or rule updates with business rationale

6. Intervention recommendation engine
- Recommend next-best actions based on severity, confidence, recurrence, and financial risk
- Supported actions: monitor, provider outreach, coding education, targeted audit, prepay review, policy update, contract review, SIU/program integrity escalation

7. Closed-loop action tracking
- Track whether recommendations were accepted, rejected, or completed
- Measure post-action changes in denial rate, coding intensity, reimbursement, and provider behavior

8. Real-time/event-driven support
- Trigger analysis on claim submission, denial, pend, appeal, or reimbursement change events
- Support asynchronous investigations and alert generation

9. New backend services/modules to add
- claim-anomaly-service
- coding-intensity-service
- provider-pattern-service
- peer-benchmark-service
- policy-gap-service
- intervention-recommendation-service
- action-outcome-service

10. Data and intelligence requirements
- Maintain provider longitudinal profiles
- Compute coding intensity score, reimbursement risk score, peer deviation score, policy gap score, and intervention priority score
- Use rules + statistical analytics + anomaly detection + LLM explanations only where needed
- Do not use LLMs for deterministic financial calculations or core anomaly scoring

11. UI visibility only
Do not add UI design specifications. Only ensure the UI exposes:
- claim anomaly workbench
- provider behavior profile
- coding intensity trend
- denial/pend/appeal linkage
- peer comparison
- policy gap recommendations
- intervention queue
- reviewer decision history
- financial impact summary
- outcome tracker
- explanation/evidence trace

12. Deliverables
Generate full production-grade code, domain models, APIs, workflows, event contracts, agent orchestration updates, database schema changes, sample seed data, tests, documentation, and Mermaid diagrams for the new capability.

Implement this as a true closed-loop operational intelligence engine:
claim event -> analysis -> provider pattern detection -> explanation -> recommendation -> human review -> intervention -> outcome tracking -> learning