import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { GlassPanel } from "../components/GlassPanel";
import { LoadingBar } from "../components/LoadingBar";
import { api } from "../lib/api";

function KpiCard({ label, value }) {
  return (
    <div className="rounded-xl border border-cx-border bg-white/[0.03] p-3">
      <p className="text-2xs uppercase tracking-wider text-cx-fgDim">{label}</p>
      <p className="mt-1 font-mono text-lg text-cx-fg">{value}</p>
    </div>
  );
}

function TrendView({ trend }) {
  const points = trend?.series || [];
  const latest = points[points.length - 1] || null;
  const maxScore = Math.max(
    ...points.flatMap((p) => [Number(p.baseline_score) || 0, Number(p.comparison_score) || 0]),
    trend?.peer_mean_score || 0,
    1
  );
  return (
    <div className="space-y-2">
      <p className="text-xs text-cx-fgDim">
        Peer mean score: <span className="font-mono">{trend?.peer_mean_score ?? 0}</span>
      </p>
      {latest ? (
        <div className="grid gap-2 md:grid-cols-3">
          <div className="rounded-lg border border-cx-border p-2 text-xs">
            <p className="text-cx-fgDim">Baseline</p>
            <p className="font-mono text-sm">{Number(latest.baseline_score).toFixed(2)}</p>
            <div className="mt-1 h-2 rounded-full bg-white/[0.08]">
              <div
                className="h-2 rounded-full bg-cyan-400/85"
                style={{ width: `${Math.max(4, (Number(latest.baseline_score) / maxScore) * 100)}%` }}
              />
            </div>
          </div>
          <div className="rounded-lg border border-cx-border p-2 text-xs">
            <p className="text-cx-fgDim">Comparison</p>
            <p className="font-mono text-sm">{Number(latest.comparison_score).toFixed(2)}</p>
            <div className="mt-1 h-2 rounded-full bg-white/[0.08]">
              <div
                className="h-2 rounded-full bg-violet-400/85"
                style={{ width: `${Math.max(4, (Number(latest.comparison_score) / maxScore) * 100)}%` }}
              />
            </div>
          </div>
          <div className="rounded-lg border border-cx-border p-2 text-xs">
            <p className="text-cx-fgDim">Peer Mean</p>
            <p className="font-mono text-sm">{Number(trend?.peer_mean_score || 0).toFixed(2)}</p>
            <div className="mt-1 h-2 rounded-full bg-white/[0.08]">
              <div
                className="h-2 rounded-full bg-emerald-400/85"
                style={{ width: `${Math.max(4, (Number(trend?.peer_mean_score || 0) / maxScore) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      ) : null}
      {points.length ? (
        <div className="rounded-lg border border-cx-border p-2">
          <p className="mb-2 text-xs text-cx-fgDim">Line + scatter view: X = period, Y = normalized score</p>
          <svg viewBox="0 0 420 170" className="h-44 w-full rounded bg-white/[0.02]">
            <line x1="30" y1="145" x2="400" y2="145" stroke="rgba(148,163,184,0.35)" strokeWidth="1" />
            <line x1="30" y1="20" x2="30" y2="145" stroke="rgba(148,163,184,0.35)" strokeWidth="1" />
            {(() => {
              const basePts = points
                .map((p, i) => {
                  const x = 60 + i * (300 / Math.max(points.length - 1, 1));
                  const y = 145 - (Number(p.baseline_score) / maxScore) * 115;
                  return `${x},${y}`;
                })
                .join(" ");
              const compPts = points
                .map((p, i) => {
                  const x = 60 + i * (300 / Math.max(points.length - 1, 1));
                  const y = 145 - (Number(p.comparison_score) / maxScore) * 115;
                  return `${x},${y}`;
                })
                .join(" ");
              const peerPts = points
                .map((_, i) => {
                  const x = 60 + i * (300 / Math.max(points.length - 1, 1));
                  const y = 145 - (Number(trend?.peer_mean_score || 0) / maxScore) * 115;
                  return `${x},${y}`;
                })
                .join(" ");
              return (
                <g>
                  <polyline points={basePts} fill="none" stroke="rgb(34 211 238)" strokeWidth="1.8" opacity="0.9" />
                  <polyline points={compPts} fill="none" stroke="rgb(167 139 250)" strokeWidth="1.8" opacity="0.95" />
                  <polyline points={peerPts} fill="none" stroke="rgb(52 211 153)" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.9" />
                </g>
              );
            })()}
            {points.map((p, i) => {
              const x = 60 + i * (300 / Math.max(points.length - 1, 1));
              const yBase = 145 - (Number(p.baseline_score) / maxScore) * 115;
              const yComp = 145 - (Number(p.comparison_score) / maxScore) * 115;
              const yPeer = 145 - (Number(trend?.peer_mean_score || 0) / maxScore) * 115;
              return (
                <g key={p.period}>
                  <line x1={x} y1={yBase} x2={x} y2={yComp} stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
                  <circle cx={x} cy={yBase} r="4" fill="rgb(34 211 238)" />
                  <circle cx={x} cy={yComp} r="4.5" fill="rgb(167 139 250)" />
                  <circle cx={x} cy={yPeer} r="3.5" fill="rgb(52 211 153)" />
                  <text x={x} y="162" textAnchor="middle" fontSize="9" fill="rgba(203,213,225,0.85)">
                    {p.period}
                  </text>
                </g>
              );
            })}
            <rect x="36" y="148" width="8" height="8" fill="rgb(34 211 238)" />
            <text x="48" y="155" fontSize="10" fill="rgb(34 211 238)">Baseline</text>
            <rect x="126" y="148" width="8" height="8" fill="rgb(167 139 250)" />
            <text x="138" y="155" fontSize="10" fill="rgb(167 139 250)">Comparison</text>
            <rect x="236" y="148" width="8" height="8" fill="rgb(52 211 153)" />
            <text x="248" y="155" fontSize="10" fill="rgb(52 211 153)">Peer</text>
          </svg>
          <div className="mt-2 grid gap-2 md:grid-cols-2">
            {points.map((p) => (
              <div key={`${p.period}-meta`} className="rounded border border-cx-border p-2 text-xs">
                <p className="font-mono">{p.period}</p>
                <p>Shift {Number(p.shift_pct).toFixed(2)}%</p>
                <p>Peer deviation {Number(p.peer_deviation || 0).toFixed(2)}</p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-xs text-cx-fgMuted">Run analysis to populate trend.</p>
      )}
    </div>
  );
}

function DistributionView({ distribution }) {
  const bins = distribution?.bell_curve_bins || {};
  const heatmap = distribution?.heatmap || [];
  const maxBin = Math.max(...Object.values(bins).map((v) => Number(v) || 0), 1);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {Object.entries(bins).map(([k, v]) => (
          <div key={k} className="rounded-lg border border-cx-border p-2">
            <p className="text-2xs text-cx-fgDim">Weight {k}</p>
            <div className="mt-1 h-2 rounded-full bg-white/[0.08]">
              <div className="h-2 rounded-full bg-emerald-400/80" style={{ width: `${Math.max(4, (Number(v) / maxBin) * 100)}%` }} />
            </div>
            <p className="mt-1 font-mono text-xs">{v}</p>
          </div>
        ))}
      </div>
      <div className="max-h-40 overflow-auto rounded-lg border border-cx-border p-2 text-xs">
        {heatmap.length ? heatmap.slice(0, 24).map((r, i) => (
          <div key={`${r.cpt_code}-${r.year}-${i}`} className="flex items-center justify-between border-b border-cx-border/40 py-1">
            <span className="font-mono">{r.cpt_code}</span>
            <span>{r.year}</span>
            <span>freq {r.frequency}</span>
            <span>w {r.weight}</span>
          </div>
        )) : <p className="text-cx-fgMuted">Run analysis to populate distribution.</p>}
      </div>
    </div>
  );
}

function AnalyzeOverlay({ open, step }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-cx-deep/75 backdrop-blur-sm"
        >
          <motion.div
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 16, opacity: 0 }}
            className="w-[min(92vw,32rem)] rounded-2xl border border-cx-accent/35 bg-cx-panel p-5 shadow-2xl"
          >
            <p className="text-xs uppercase tracking-[0.2em] text-cx-accent">Analyzing...</p>
            <p className="mt-2 text-sm text-cx-fgMuted">Running coding intensity shift pipeline for selected provider and CPT range.</p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/[0.08]">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-400"
                animate={{ x: ["-10%", "105%"] }}
                transition={{ repeat: Infinity, duration: 1.1, ease: "linear" }}
                style={{ width: "30%" }}
              />
            </div>
            <p className="mt-3 text-sm text-cx-fg">{step}</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SparkBars({ rows, valueKey, colorClass = "bg-cyan-400/80", labelFormatter }) {
  const maxVal = Math.max(...rows.map((r) => Math.abs(Number(r[valueKey]) || 0)), 1);
  return (
    <div className="space-y-2">
      {rows.map((r, idx) => {
        const v = Number(r[valueKey]) || 0;
        const w = Math.max(6, (Math.abs(v) / maxVal) * 100);
        return (
          <div key={idx} className="rounded-lg border border-cx-border/60 p-2">
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-mono">{labelFormatter ? labelFormatter(r) : idx}</span>
              <span className={v > 0 ? "text-rose-300" : "text-emerald-300"}>
                {v > 0 ? "+" : ""}
                {v}
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/[0.08]">
              <div className={`h-2 rounded-full ${colorClass}`} style={{ width: `${w}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function CodingIntensityShiftWorkbenchPage() {
  const outlet = useOutletContext() || {};
  const selectedProvider = outlet.providerId || "";
  const [providers, setProviders] = useState([]);
  const [providerId, setProviderId] = useState(selectedProvider);
  const [claims, setClaims] = useState([]);
  const [summary, setSummary] = useState(null);
  const [trend, setTrend] = useState(null);
  const [distribution, setDistribution] = useState(null);
  const [modifierDrift, setModifierDrift] = useState(null);
  const [reimbursementDrift, setReimbursementDrift] = useState(null);
  const [siteOfCareShift, setSiteOfCareShift] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busyAnalyze, setBusyAnalyze] = useState(false);
  const [busyCase, setBusyCase] = useState(false);
  const [error, setError] = useState("");
  const [caseMsg, setCaseMsg] = useState("");
  const [assignee, setAssignee] = useState("Program Integrity");
  const [comment, setComment] = useState("Potential aggressive coding pattern. Review sampled Claim ICN records.");
  const [cptStart, setCptStart] = useState("99211");
  const [cptEnd, setCptEnd] = useState("99215");
  const [analyzeStep, setAnalyzeStep] = useState("Preparing claim history...");
  const [activeWorkbench, setActiveWorkbench] = useState("modifier");
  const baselineYear = 2024;
  const comparisonYear = 2025;

  useEffect(() => {
    setProviderId(selectedProvider || "");
  }, [selectedProvider]);

  useEffect(() => {
    async function loadProviders() {
      try {
        // Use the same provider source as top-bar selector.
        const r = await api("/providers");
        const items = r.items || [];
        setProviders(items);
        if (!selectedProvider && items.length) {
          const sarah = items.find((p) => /sarah chen/i.test(p.name || ""));
          setProviderId(sarah?.id || items[0].id);
        }
      } catch (e) {
        try {
          const fallback = await api("/coding-intensity/providers");
          setProviders(fallback.items || []);
        } catch {
          setError(e.message || String(e));
        }
      }
    }
    loadProviders();
  }, [selectedProvider]);

  useEffect(() => {
    if (!providerId) return;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [s, t, d, c, m, r, soc] = await Promise.all([
          api(`/coding-intensity/${providerId}/summary`),
          api(`/coding-intensity/${providerId}/trend`),
          api(`/coding-intensity/${providerId}/distribution`),
          api(`/coding-intensity/${providerId}/claims`),
          api(`/coding-intensity/${providerId}/modifier-drift`),
          api(`/coding-intensity/${providerId}/reimbursement-drift`),
          api(`/coding-intensity/${providerId}/site-of-care-shift`),
        ]);
        setSummary(s);
        setTrend(t);
        setDistribution(d);
        setClaims(c.items || []);
        setModifierDrift(m);
        setReimbursementDrift(r);
        setSiteOfCareShift(soc);
      } catch (e) {
        setError(e.message || String(e));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [providerId]);

  const kpis = summary?.kpis || {};
  const scenarioRows = useMemo(() => {
    const baseline = analysis?.baseline_frequency || [];
    const comp = analysis?.comparison_frequency || [];
    return baseline.map((row, idx) => ({
      cpt: row.cpt_code,
      weight: row.weight,
      year1: row.frequency,
      year2: comp[idx]?.frequency || 0,
    }));
  }, [analysis]);

  async function runAnalysis() {
    if (!providerId) return;
    setBusyAnalyze(true);
    setError("");
    const steps = [
      "Loading paid claims for provider...",
      "Aggregating CPT frequencies in selected range...",
      "Calculating weighted intensity for Year 1 and Year 2...",
      "Detecting shift, peer deviation, severity, and exposure...",
      "Generating explainable shift narrative...",
    ];
    let idx = 0;
    setAnalyzeStep(steps[0]);
    const timer = window.setInterval(() => {
      idx = (idx + 1) % steps.length;
      setAnalyzeStep(steps[idx]);
    }, 700);
    const started = Date.now();
    try {
      const r = await api("/coding-intensity/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider_id: providerId,
          baseline_year: baselineYear,
          comparison_year: comparisonYear,
          cpt_start: cptStart,
          cpt_end: cptEnd,
        }),
      });
      setAnalysis(r);
      const [s, t, d, c, m, rd, soc] = await Promise.all([
        api(`/coding-intensity/${providerId}/summary`),
        api(`/coding-intensity/${providerId}/trend`),
        api(`/coding-intensity/${providerId}/distribution`),
        api(`/coding-intensity/${providerId}/claims`),
        api(`/coding-intensity/${providerId}/modifier-drift`),
        api(`/coding-intensity/${providerId}/reimbursement-drift`),
        api(`/coding-intensity/${providerId}/site-of-care-shift`),
      ]);
      setSummary(s);
      setTrend(t);
      setDistribution(d);
      setClaims(c.items || []);
      setModifierDrift(m);
      setReimbursementDrift(rd);
      setSiteOfCareShift(soc);
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      const minVisibleMs = 1200;
      const elapsed = Date.now() - started;
      if (elapsed < minVisibleMs) {
        await new Promise((resolve) => window.setTimeout(resolve, minVisibleMs - elapsed));
      }
      window.clearInterval(timer);
      setBusyAnalyze(false);
    }
  }

  async function createCase() {
    if (!analysis || !providerId) return;
    setBusyCase(true);
    setCaseMsg("");
    try {
      const r = await api("/coding-intensity/create-case", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider_id: providerId,
          severity: analysis.severity,
          exposure: analysis.financial_exposure?.total_exposure || 0,
          summary:
            analysis.explanation?.plain_english ||
            "Coding intensity shift review initiated.",
          assignee,
          comment,
        }),
      });
      setCaseMsg(`Case created: ${r.case_id}`);
      const s = await api(`/coding-intensity/${providerId}/summary`);
      setSummary(s);
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setBusyCase(false);
    }
  }

  return (
    <div className="space-y-6">
      {loading && <LoadingBar />}
      <GlassPanel>
        <p className="text-2xs uppercase tracking-[0.2em] text-cx-accent">Coding Intensity Shift Workbench</p>
        <h1 className="mt-1 text-xl font-semibold text-cx-fg">Post-pay coding intensity detection and investigation</h1>
        <p className="mt-2 text-sm text-cx-fgMuted">
          Detect, explain, and operationalize CPT/procedure coding intensity shifts. Governance is post-pay only. This module flags patterns and creates Program Integrity cases; it does not trigger claim denials.
        </p>
      </GlassPanel>

      <GlassPanel>
        <div className="grid gap-3 md:grid-cols-5">
          <KpiCard label="Providers Monitored" value={kpis.providers_monitored ?? 0} />
          <KpiCard label="High-Risk Shifts" value={kpis.high_risk_shifts ?? 0} />
          <KpiCard label="Avg Coding Shift" value={`${kpis.avg_coding_shift ?? 0}%`} />
          <KpiCard label="Paid Exposure" value={`$${kpis.paid_exposure ?? 0}`} />
          <KpiCard label="Denial Exposure" value={`$${kpis.denial_exposure ?? 0}`} />
        </div>
      </GlassPanel>

      <GlassPanel>
        <div className="grid gap-3 md:grid-cols-4">
          <label className="text-xs text-cx-fgMuted">
            Provider
            <select className="mt-1 w-full rounded-lg border border-cx-border bg-cx-deep p-2 text-sm" value={providerId} onChange={(e) => setProviderId(e.target.value)}>
              <option value="">Select provider</option>
              {providers.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-cx-fgMuted">
            CPT Start
            <input className="mt-1 w-full rounded-lg border border-cx-border bg-cx-deep p-2 text-sm" value={cptStart} onChange={(e) => setCptStart(e.target.value)} />
          </label>
          <label className="text-xs text-cx-fgMuted">
            CPT End
            <input className="mt-1 w-full rounded-lg border border-cx-border bg-cx-deep p-2 text-sm" value={cptEnd} onChange={(e) => setCptEnd(e.target.value)} />
          </label>
          <button type="button" onClick={runAnalysis} disabled={!providerId || busyAnalyze} className="mt-5 rounded-lg border border-cx-accent/50 bg-cx-accent/15 px-3 py-2 text-sm text-cx-fg">
            {busyAnalyze ? "Analyzing..." : "Analyze Shift"}
          </button>
        </div>
        <p className="mt-2 text-xs text-cx-fgDim">
          Step 1: select provider (top bar or here) {"->"} Step 2: paid claims load {"->"} Step 3-6: analyze CPT range and explain shift.
        </p>
      </GlassPanel>

      <GlassPanel>
        <p className="text-sm font-semibold text-cx-fg">Provider paid claims (Claim ID / Claim ICN)</p>
        <p className="mt-1 text-xs text-cx-fgDim">
          Loaded claims: <span className="font-mono">{claims.length}</span>
        </p>
        <div className="mt-2 max-h-52 overflow-auto rounded-xl border border-cx-border">
          <table className="w-full text-left text-xs">
            <thead className="bg-white/[0.03] text-cx-fgMuted">
              <tr>
                <th className="p-2">Claim ID</th>
                <th className="p-2">Claim ICN</th>
                <th className="p-2">Service Date</th>
                <th className="p-2">Paid</th>
              </tr>
            </thead>
            <tbody>
              {claims.slice(0, 30).map((c) => (
                <tr key={c.claim_id} className="border-t border-cx-border/60">
                  <td className="p-2 font-mono">{c.claim_id?.slice(0, 8)}...</td>
                  <td className="p-2 font-mono">{c.claim_icn}</td>
                  <td className="p-2">{c.service_from}</td>
                  <td className="p-2">${c.total_paid}</td>
                </tr>
              ))}
              {!claims.length && (
                <tr>
                  <td className="p-2 text-cx-fgDim" colSpan={4}>No paid claims loaded yet for this provider.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </GlassPanel>

      <GlassPanel>
        <p className="text-sm font-semibold text-cx-fg">Coding Intensity Shift Scenario</p>
        <p className="mt-2 text-sm text-cx-fgMuted">
          Evaluation &amp; Management CPT range <span className="font-mono">99211-99215</span> shows an upward coding intensity shift with movement from lower to higher-weight visit levels.
        </p>
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          <span
            className={`rounded-full border px-2 py-0.5 ${
              (analysis?.shift_pct || 0) >= 8
                ? "border-rose-400/40 bg-rose-500/20 text-rose-200"
                : (analysis?.shift_pct || 0) >= 4
                  ? "border-amber-400/40 bg-amber-500/20 text-amber-200"
                  : "border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
            }`}
          >
            Shift severity: {analysis?.severity || "pending"}
          </span>
          <span className="rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2 py-0.5 text-cyan-100">
            CPT movement: 99211 {"->"} 99214
          </span>
          <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-2 py-0.5 text-violet-100">
            Reason: higher-weight code share increase
          </span>
          <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-emerald-100">
            Peer context: compared with specialty cohort
          </span>
        </div>
        <p className="mt-1 text-xs text-cx-fgDim">
          Weighted average intensity is calculated for Year 1 vs Year 2, then normalized, compared to peers, and translated into financial and investigation actions.
        </p>
        <div className="mt-3 overflow-auto rounded-xl border border-cx-border">
          <table className="w-full text-left text-xs">
            <thead className="bg-white/[0.03] text-cx-fgMuted">
              <tr>
                <th className="p-2">CPT</th><th className="p-2">Weight</th><th className="p-2">Year 1 Freq</th><th className="p-2">Year 2 Freq</th>
              </tr>
            </thead>
            <tbody>
              {(scenarioRows.length ? scenarioRows : [
                { cpt: "99211", weight: 1, year1: 100, year2: 75 },
                { cpt: "99212", weight: 2, year1: 100, year2: 100 },
                { cpt: "99213", weight: 3, year1: 100, year2: 100 },
                { cpt: "99214", weight: 4, year1: 50, year2: 75 },
                { cpt: "99215", weight: 5, year1: 100, year2: 100 },
              ]).map((r) => (
                <tr key={r.cpt} className="border-t border-cx-border/60">
                  <td className="p-2 font-mono">{r.cpt}</td>
                  <td className="p-2">{r.weight}</td>
                  <td className="p-2">{r.year1}</td>
                  <td className="p-2">{r.year2}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 grid gap-2 md:grid-cols-3">
          <div className="rounded-lg border border-cx-border p-2 text-xs">Year 1 Score: <span className="font-mono">{analysis?.baseline_score ?? "288.89"}</span></div>
          <div className="rounded-lg border border-cx-border p-2 text-xs">Year 2 Score: <span className="font-mono">{analysis?.comparison_score ?? "305.56"}</span></div>
          <div className="rounded-lg border border-cx-border p-2 text-xs">Shift: <span className="font-mono">{analysis?.shift_pct != null ? `${analysis.shift_pct}%` : "+5.77%"}</span></div>
        </div>
      </GlassPanel>

      <div className="grid gap-6 xl:grid-cols-2">
        <GlassPanel>
          <p className="text-sm font-semibold text-cx-fg">Trend Chart (provider vs peer)</p>
          <TrendView trend={trend} />
        </GlassPanel>
        <GlassPanel>
          <p className="text-sm font-semibold text-cx-fg">Distribution View (bell curve + heatmap)</p>
          <DistributionView distribution={distribution} />
        </GlassPanel>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <GlassPanel>
          <p className="text-sm font-semibold text-cx-fg">Explainability Panel</p>
          <p className="mt-2 text-sm text-cx-fgMuted">{analysis?.explanation?.plain_english || "Run analysis to generate plain English explanation with CPT movement and peer context."}</p>
          <div className="mt-3 text-xs text-cx-fgMuted">
            Uses CPT category, CPT descriptions, frequency movement, paid dollars, denial dollars, and peer-group comparison.
          </div>
        </GlassPanel>
        <GlassPanel>
          <p className="text-sm font-semibold text-cx-fg">Financial Exposure Panel</p>
          <div className="mt-2 space-y-2 text-sm">
            <p>Paid Exposure: <span className="font-mono">${analysis?.financial_exposure?.paid_exposure ?? 0}</span></p>
            <p>Denial Exposure: <span className="font-mono">${analysis?.financial_exposure?.denial_exposure ?? 0}</span></p>
            <p>Total Exposure: <span className="font-mono">${analysis?.financial_exposure?.total_exposure ?? 0}</span></p>
          </div>
          <div className="mt-2 h-2 w-full rounded-full bg-white/[0.08]">
            <div
              className="h-2 rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-400"
              style={{
                width: `${Math.min(100, Math.max(8, Number(analysis?.financial_exposure?.total_exposure || 0) / 250))}%`,
              }}
            />
          </div>
        </GlassPanel>
      </div>

      <GlassPanel>
        <p className="text-sm font-semibold text-cx-fg">Case Creation Panel</p>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <input className="rounded-lg border border-cx-border bg-cx-deep p-2 text-sm" value={assignee} onChange={(e) => setAssignee(e.target.value)} placeholder="Assignee" />
          <input className="rounded-lg border border-cx-border bg-cx-deep p-2 text-sm md:col-span-2" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Review comments" />
        </div>
        <button type="button" onClick={createCase} disabled={!analysis || busyCase} className="mt-3 rounded-lg border border-cx-accent/50 bg-cx-accent/15 px-3 py-2 text-sm text-cx-fg">
          {busyCase ? "Creating case..." : "Create investigation case"}
        </button>
        {caseMsg && <p className="mt-2 text-xs text-emerald-300">{caseMsg}</p>}
        <p className="mt-3 text-xs text-cx-fgDim">HITL history stores comments and case initiation only. No approval workflow. Terminology in this module uses Claim ID / Claim ICN.</p>
      </GlassPanel>

      <GlassPanel>
        <p className="text-sm font-semibold text-cx-fg">Operational Drift Workbenches</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            { id: "modifier", label: "Modifier Drift" },
            { id: "reimbursement", label: "Reimbursement Drift" },
            { id: "site", label: "Site of Care Shift" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveWorkbench(tab.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs ${
                activeWorkbench === tab.id
                  ? "border-cx-accent/50 bg-cx-accent/20 text-cx-fg"
                  : "border-cx-border bg-white/[0.03] text-cx-fgDim"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeWorkbench === "modifier" && (
          <div className="mt-3 rounded-xl border border-cx-border p-3">
            <p className="text-xs font-semibold text-cx-fg">Modifier Drift</p>
            <p className="mt-1 text-2xs text-cx-fgDim">
              Modifier utilization shift across years (e.g. 25, 59) for selected provider.
            </p>
            {(modifierDrift?.top_drift_modifiers || []).length ? (
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <SparkBars
                  rows={(modifierDrift?.top_drift_modifiers || []).slice(0, 6)}
                  valueKey="delta"
                  colorClass="bg-rose-400/80"
                  labelFormatter={(r) => `${r.modifier} (${r.baseline}->${r.comparison})`}
                />
                <div className="rounded-lg border border-cx-border/60 p-3 text-xs">
                  <p className="text-cx-fgDim">Top drift reasons</p>
                  <ul className="mt-2 list-disc pl-4 text-cx-fgMuted">
                    <li>Documentation template changes can increase modifier frequency.</li>
                    <li>RCM workflow behavior can alter modifier attachment patterns.</li>
                    <li>Drift above peer norms can indicate coding intensity risk.</li>
                  </ul>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-cx-fgDim text-xs">No modifier drift data yet.</p>
            )}
          </div>
        )}

        {activeWorkbench === "reimbursement" && (
          <div className="mt-3 rounded-xl border border-cx-border p-3">
            <p className="text-xs font-semibold text-cx-fg">Reimbursement Drift</p>
            <p className="mt-1 text-2xs text-cx-fgDim">
              Year-over-year paid amount per coding frequency to detect reimbursement inflation trend.
            </p>
            {(reimbursementDrift?.year_over_year || []).length ? (
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <SparkBars
                  rows={(reimbursementDrift?.year_over_year || []).slice(0, 6)}
                  valueKey="paid_per_frequency_pct_change"
                  colorClass="bg-amber-400/80"
                  labelFormatter={(r) => `${r.from_year}->${r.to_year}`}
                />
                <div className="rounded-lg border border-cx-border/60 p-3">
                  <svg viewBox="0 0 360 150" className="h-36 w-full rounded bg-white/[0.02]">
                    <line x1="24" y1="126" x2="340" y2="126" stroke="rgba(148,163,184,.3)" />
                    {(reimbursementDrift?.series || []).map((p, i, arr) => {
                      const maxY = Math.max(...arr.map((x) => Number(x.paid_per_frequency) || 0), 1);
                      const x = 40 + i * (260 / Math.max(arr.length - 1, 1));
                      const y = 126 - (Number(p.paid_per_frequency) / maxY) * 96;
                      return (
                        <g key={p.year}>
                          <circle cx={x} cy={y} r="4" fill="rgb(251 191 36)" />
                          <text x={x} y="142" fontSize="9" textAnchor="middle" fill="rgba(203,213,225,.85)">{p.year}</text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-cx-fgDim text-xs">No reimbursement drift data yet.</p>
            )}
          </div>
        )}

        {activeWorkbench === "site" && (
          <div className="mt-3 rounded-xl border border-cx-border p-3">
            <p className="text-xs font-semibold text-cx-fg">Site of Care Shift</p>
            <p className="mt-1 text-2xs text-cx-fgDim">
              Encounter setting migration (IP/OP/ASC/etc.) and latest-year directional movement.
            </p>
            {(siteOfCareShift?.latest_shift || []).length ? (
              <div className="mt-3 grid gap-2">
                {(siteOfCareShift.latest_shift || []).slice(0, 8).map((row) => {
                  const total = Math.max(1, Number(row.baseline) + Number(row.comparison));
                  const baseW = (Number(row.baseline) / total) * 100;
                  const compW = (Number(row.comparison) / total) * 100;
                  return (
                    <div key={row.site_of_care} className="rounded-lg border border-cx-border/60 p-2">
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-mono">{row.site_of_care}</span>
                        <span className={row.delta > 0 ? "text-amber-300" : "text-emerald-300"}>
                          {row.baseline}{"->"}{row.comparison} ({row.delta > 0 ? "+" : ""}{row.delta})
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white/[0.08]">
                        <div className="h-2 rounded-l-full bg-cyan-400/75 inline-block" style={{ width: `${baseW}%` }} />
                        <div className="h-2 rounded-r-full bg-violet-400/75 inline-block" style={{ width: `${compW}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-2 text-cx-fgDim text-xs">No site-of-care shift data yet.</p>
            )}
          </div>
        )}
      </GlassPanel>

      <GlassPanel>
        <p className="text-sm font-semibold text-cx-fg">Operational Review Lifecycle</p>
        <p className="mt-1 text-2xs text-cx-fgDim">
          End-to-end post-pay workflow from provider selection to Program Integrity case action.
        </p>
        <div className="mt-2 grid gap-2 text-xs md:grid-cols-2">
          <div className="rounded-lg border border-cx-border p-2">
            <span className="text-cx-fgDim">1. Provider in scope</span>
            <div className="font-mono">{providerId ? "Selected" : "Not selected"}</div>
          </div>
          <div className="rounded-lg border border-cx-border p-2">
            <span className="text-cx-fgDim">2. Paid claims loaded</span>
            <div className="font-mono">{claims.length} claims</div>
          </div>
          <div className="rounded-lg border border-cx-border p-2">
            <span className="text-cx-fgDim">3. CPT range configured</span>
            <div className="font-mono">{cptStart}-{cptEnd}</div>
          </div>
          <div className="rounded-lg border border-cx-border p-2">
            <span className="text-cx-fgDim">4. Shift analysis</span>
            <div className="font-mono">{analysis ? "Completed" : "Pending"}</div>
          </div>
          <div className="rounded-lg border border-cx-border p-2">
            <span className="text-cx-fgDim">5. Peer & financial impact</span>
            <div className="font-mono">
              {analysis ? `${Number(analysis.shift_pct || 0).toFixed(2)}% shift` : "Pending"}
            </div>
          </div>
          <div className="rounded-lg border border-cx-border p-2">
            <span className="text-cx-fgDim">6. Program Integrity case</span>
            <div className="font-mono">{summary?.cases?.length || 0} cases</div>
          </div>
          <div className="rounded-lg border border-cx-border p-2 md:col-span-2">
            <span className="text-cx-fgDim">7. HITL review notes</span>
            <div className="font-mono">{caseMsg ? "Latest case includes reviewer comments" : "Captured when case is created"}</div>
          </div>
        </div>
      </GlassPanel>

      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      <AnalyzeOverlay open={busyAnalyze} step={analyzeStep} />
    </div>
  );
}
