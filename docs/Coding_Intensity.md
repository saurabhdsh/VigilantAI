Enhance the existing TCS Vigilant AI application by rebuilding the “Coding Intensity” page as the core operational page of the Provider Coding Behavior and Policy Action Engine.

Purpose:
This page must function as the primary real-time detection and investigation workbench for provider coding behavior. It should not be a passive dashboard. It must actively detect patterns and trends indicative of coding intensity shifts across a variety of codes that may lead to higher reimbursements and drive downstream actions such as monitoring, provider education, policy change, audit, prepay edits, or program integrity escalation.

Primary use cases to support:
- provider submits claims with suspected upcoding
- payer rejects or pends claims due to coding concerns
- repeated high-level CPT/E&M/DRG behavior emerges over time
- modifier usage shifts drive reimbursement increase
- place-of-service or site-of-care changes increase reimbursement
- units inflation appears without justified complexity change
- documentation mismatch patterns appear across claims
- reimbursement rises without proportional utilization increase

Build the following functionality:

1. Claim-level anomaly detection
- evaluate incoming claims and claim lines in near real time
- detect suspicious code level inflation
- detect modifier anomalies
- detect units anomalies
- detect diagnosis-procedure inconsistency
- detect place-of-service/site-of-care reimbursement shifts
- detect abnormal reimbursement jumps at claim and claim-line level

2. Provider coding behavior profile
- build and maintain longitudinal provider coding profiles
- track code mix by time period
- track high-value code frequency
- track denial, pend, appeal, and overturn history
- track reimbursement per claim, per episode, per member, and per encounter
- detect whether behavior is isolated or repeated

3. Coding intensity scoring
Create and persist:
- claim coding intensity score
- provider coding intensity score
- reimbursement inflation score
- peer deviation score
- anomaly confidence score
- financial impact score
- severity score

4. Trend and drift detection
- detect month-over-month and quarter-over-quarter code mix drift
- detect code-family migration
- detect repeated escalation to higher-paying codes
- detect sudden changes after operational/system events
- distinguish one-off anomalies from behavior patterns

5. Peer comparison
- compare provider against peer groups by specialty, geography, facility type, line of business, and network
- identify whether provider is outside normal peer behavior
- support percentile and benchmark-based comparisons

6. Root-cause support
- generate evidence-backed likely causes such as possible upcoding, documentation gap, RCM behavior shift, EHR template influence, legitimate complexity change, or policy gap
- do not use LLMs for deterministic scoring
- use rule and analytics engine first, then use reasoning layer for explanation

7. Investigation workflow
- allow opening investigation cases directly from flagged claims/providers
- capture reviewer notes
- capture true positive / false positive / inconclusive outcome
- capture linked actions and follow-up decisions

8. Action generation
Generate next-best actions such as:
- monitor
- provider outreach
- coding education
- targeted audit
- prepay review
- policy review
- SIU/program integrity escalation

9. UI visibility only
Do not add visual design specifications. Ensure the page visibly exposes:
- claim anomaly workbench
- flagged claims list
- provider coding behavior profile
- coding intensity trend
- code mix drift
- peer comparison
- denial/pend/appeal linkage
- severity and financial impact
- recommendation summary
- investigation history
- explanation and evidence trace

10. Backend/services
Build or enhance:
- claim-anomaly-service
- coding-intensity-service
- provider-pattern-service
- peer-benchmark-service
- investigation-service
- coding-action-trigger-service

11. Deliverables
- full production-grade implementation
- APIs
- event-driven workflows
- scoring logic
- domain models
- persistence schema
- tests
- documentation
- mermaid diagrams