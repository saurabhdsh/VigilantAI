# VigilantAI — Functional Demo Guide (Step by Step)

Use this script to demonstrate **TCS Vigilant AI** end-to-end: governed analytics, multi-step provider journeys, agent traces, recommendations, and optional **AWS Bedrock** copilot.

**Suggested duration:** 25–40 minutes (full) · 12–15 minutes (executive quick path)

---

## 0. Before you start

### Choose how to run

| Mode | Start | UI | API docs |
|------|--------|-----|----------|
| **No Docker** | `./setup_without_docker.sh --start` | http://localhost:5173 | http://localhost:8000/docs |
| **Docker** | `docker compose up --build` | http://localhost:5173 | http://localhost:8000/docs |

### Demo credentials (seeded)

| Field | Value |
|-------|--------|
| Email | `admin@example.com` |
| Password | `ChangeMe!Vigilant1` |

### Demo provider (use for all provider-scoped pages)

Select **Sarah Chen, MD** in the **top bar** provider dropdown.

- Richest seed data: 12 monthly claims, coding drift, network encounters, cost metrics, recommendations.
- Auto-selected on first visit when seeded data is present.

### Optional: Bedrock / Copilot

- **Bedrock:** `BEDROCK_ENABLED=true` in `backend/.env` + `aws configure` on the machine.
- **OpenAI:** `OPENAI_API_KEY` in `backend/.env`.
- Confirm in API logs: `LLM providers ready: 1 | default: bedrock` (or open Copilot dock → provider dropdown).

### Demo narrative (one-liner)

> *“A payer sees suspicious coding on claims. VigilantAI detects patterns, compares peers, explains drivers, recommends governed actions, and tracks outcomes — with human review and audit.”*

---

## Demo flow overview

```mermaid
flowchart LR
  Login --> Overview
  Overview --> Step1[Coding Step 1]
  Step1 --> Network[Network Step 2]
  Network --> Digital[Digital Step 3]
  Digital --> Transform[Transformation Step 4]
  Transform --> Actions[Recommendations]
  Actions --> Agents[Agents]
  Agents --> Audit[Audit]
  Copilot[Copilot / Bedrock] -.-> Step1
  Copilot -.-> Network
```

---

## Step 1 — Login & brand

1. Open **http://localhost:5173/login**
2. Point out **TCS logo** (top-left) and sign-in panel.
3. Sign in with demo credentials above.
4. **Say:** *“Role-gated access; JWT-backed API; no secrets in the UI.”*

---

## Step 2 — Command overview (Platform)

**Nav:** Overview (`/`)

1. Let the dashboard load (KPI cards animate in).
2. Walk through:
   - **Open alerts / pending recommendations / open investigations**
   - **Business outcomes** — gauges, radar, bars (not raw JSON)
   - **Operational pulse** — donut split of open work
   - **Recent anomalies** — severity-colored feed
   - **Action queue** — priority bars and urgency
3. Click **Refresh** to show live API pull.
4. **Say:** *“Executive pulse ties operational load to strategic outcome indices and the prioritized action queue.”*

**Executive quick path:** Stop here + Copilot (Step 12) if time is short.

---

## Step 3 — Set provider context

1. In the **top bar**, open the provider dropdown.
2. Select **Sarah Chen, MD**.
3. **Say:** *“Provider scope applies across coding, network, digital, and intelligence workbenches.”*

---

## Step 4 — Coding intensity (Step 1a)

**Nav:** Coding intensity workbench (`/coding`)

1. Page loads peer z-score, intensity proxy, peer sample size.
2. **Say:** *“Deterministic analytics first — z-scores and intensity proxies are computed in the platform, not invented by the LLM.”*
3. Expand raw payload only if technical audience asks for API traceability.

---

## Step 5 — Coding Intensity Shift Workbench (Step 1b) ★ flagship

**Nav:** Coding Intensity Shift Workbench (`/coding-intensity-shift`)

**Important:** Use UI at **http://localhost:5173/coding-intensity-shift** (not port 8000).

1. Confirm **Sarah Chen** is selected (or pick her in-page if empty).
2. Walk the workbench sections in order:
   - **Paid claims** load for the provider
   - **Monthly intensity bars** — 12-month claim pattern
   - **CPT range / shift analysis** — year-over-year coding movement
   - **Policy gaps** — repeated denial scenarios with gap scores
   - **Peer comparison** — deviation from cohort
   - **Recommendations** — pending coding actions (monitor, audit, education, etc.)
3. If a claim row exists, mention **claim-level suspicion** and link to denials/pends.
4. **Say:** *“This is the closed loop: claim event → pattern → peer context → policy gap → recommended intervention.”*

---

## Step 6 — Network comparison & management (Step 2)

**Nav:** Network (`/network`)

1. Ensure **Sarah Chen** + **90-day** window (default).
2. Demo sections:
   - **Executive KPIs** — in-network %, IP/OP, steerage $, peer cohort
   - **Utilization gauge** vs target
   - **Site-of-care donut** — IP / OP / ASC mix
   - **Peer comparison** — provider vs median + percentiles
   - **Trends** — monthly in-network and site-of-care
   - **Cost & utilization** — PMPM, per encounter, steerage opportunity
   - **Network & contract** — product line + benchmark gaps
   - **Operational drill-down** — facilities + top OON claims
   - **Network management queue** — steerage recommendations
   - **AI network interventions** — narrative + levers (Bedrock if enabled)
3. Click **Regenerate** on AI interventions to show LLM path.
4. **Say:** *“Network management connects utilization leakage to dollar steerage and governed network actions.”*

---

## Step 7 — Digital deflection (Step 3)

**Nav:** Digital (`/digital`)

1. With provider selected, show:
   - Digital propensity, manual vs digital contacts
   - Friction score, portal sessions, API calls
2. **Say:** *“High manual volume + low digital adoption = deflection opportunity for provider experience and cost.”*

---

## Step 8 — Transformation (Step 4)

**Nav:** Transformation (`/transformation`)

1. Review transformation / outcome-oriented metrics for the provider journey.
2. **Say:** *“Step 4 closes the loop on program impact — tying interventions to measurable shift.”*

---

## Step 9 — Recommendations (Actions)

**Nav:** Recommendations (`/recommendations`)

1. Show the **next-best-action queue**: title, type, priority, urgency, owner team.
2. Filter mentally by `coding_*` vs `network_*` rec types from earlier steps.
3. **Say:** *“Recommendations are deduped and prioritized; analysts accept or route to investigation.”*

---

## Step 10 — Agents & traces (Intelligence)

**Nav:** Agents (`/agents`)

1. Show registered agents (e.g. `network_mix_analysis_agent`, coding agents).
2. Explain **evidence artifacts** and **agent trace** on recommendations.
3. **Say:** *“Every synthesis is grounded in evidence bundles — agents produce IDs the UI and audit can reference.”*

---

## Step 11 — Audit (Governance)

**Nav:** Audit (`/audit`)

1. Show audit records: who did what, when, on which entity.
2. **Say:** *“Governance and HITL are first-class — required for payer program integrity.”*

---

## Step 12 — Copilot / Bedrock (cross-cutting)

**UI:** Copilot dock (side/bottom panel on most pages)

1. Confirm provider **Sarah Chen** is selected (copilot uses provider context).
2. Pick **bedrock** or **openai** in the provider dropdown (if listed).
3. Ask a sample question, e.g.:
   - *“Summarize why this provider might be flagged for coding intensity, using only data in context.”*
   - *“What network steerage actions are suggested for this provider?”*
4. Point out **citations** and that answers must not invent dollars/scores.
5. **Say:** *“LLM is for narrative synthesis only; scores and dollars come from deterministic services.”*

---

## Step 13 — API & architecture (technical audience, optional)

1. Open **http://localhost:8000/docs**
2. Highlight route groups:
   - `/dashboard/*` — overview KPIs
   - `/analytics/network/*` — network dashboard + AI interventions
   - `/coding-intelligence/*` — behavior profile, trends, policy gaps
   - `/copilot/*` — providers + ask
3. **Say:** *“Same contracts power the UI, integrations, and future event-driven workers.”*

---

## Troubleshooting during demo

| Issue | Fix |
|-------|-----|
| Provider-scoped page empty | Select **Sarah Chen** in top bar |
| Network “Internal Server Error” | `docker compose up -d --build api` (Postgres `to_char` fix) |
| Site-of-care mix empty | `cd backend && .venv/bin/python scripts/seed_data.py` |
| Copilot shows template only | Enable Bedrock/OpenAI in `backend/.env` + credentials |
| `/coding-intensity-shift` 404 on :8000 | Use **:5173** for UI routes |
| Stale UI after git pull | Hard refresh (Cmd+Shift+R) or rebuild `web` container |

---

## Clone on another Mac (recap)

```bash
git clone https://github.com/saurabhdsh/VigilantAI.git
cd VigilantAI
./setup_without_docker.sh --start
# Login → Sarah Chen → follow steps above
git pull   # after updates on main
```

---

## Suggested talking order by audience

| Audience | Path |
|----------|------|
| **Executive** | Login → Overview → Network KPIs → Recommendations → Copilot |
| **Clinical / payment integrity** | Step 5 (Coding Shift) → Step 6 (Network) → Recommendations → Audit |
| **Engineering** | Step 5 → Agents → API docs → Copilot providers endpoint |
| **Full platform** | All steps 1–12 in order (~35 min) |

---

## Seed data anchors (for Q&A)

| Entity | Notes |
|--------|--------|
| **Sarah Chen, MD** | Anchor provider — monthly claims, coding drift, network mix |
| **James Morrison / Elena Vasquez** | Peer cohort members for comparison |
| **Narrow Network A** | Commercial PPO network in seed |
| **admin@example.com** | Admin role, full nav access |

---

*Last updated for main branch: Overview visuals, Network workbench, Bedrock router, login TCS logo, `setup_without_docker.sh`.*
