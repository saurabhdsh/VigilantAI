import { useId } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Building2,
  DollarSign,
  FileText,
  Network,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import clsx from "clsx";

const SITE_COLORS = {
  IP: "#f43f5e",
  OP: "#22d3ee",
  ASC: "#a78bfa",
  HHA: "#34d399",
};

function pct(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return n <= 1 ? n * 100 : n;
}

export function NetworkKpiCard({ label, value, sub, tone = "default", delay = 0, icon: Icon }) {
  const tones = {
    default: "border-cx-border/80 from-white/[0.05] to-cx-deep/50",
    accent: "border-cx-accent/30 from-cx-accent/15 via-cx-panel/40 to-cx-deep/60",
    warn: "border-amber-400/30 from-amber-500/10 to-cx-deep/50",
    good: "border-emerald-400/25 from-emerald-500/10 to-cx-deep/50",
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4 }}
      className={clsx("relative overflow-hidden rounded-2xl border bg-gradient-to-br p-4", tones[tone])}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">{label}</p>
          <p className="mt-1 font-display text-2xl font-semibold tracking-tight text-cx-fg">{value}</p>
          {sub ? <p className="mt-1 text-[11px] text-cx-fgMuted">{sub}</p> : null}
        </div>
        {Icon ? (
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-cx-accent">
            <Icon className="h-4 w-4" strokeWidth={1.75} />
          </span>
        ) : null}
      </div>
    </motion.div>
  );
}

export function InNetworkGauge({ value, target, gapPct }) {
  const uid = useId().replace(/:/g, "");
  const score = pct(value);
  const tgt = pct(target);
  const r = 40;
  const stroke = 9;
  const c = 2 * Math.PI * r;
  const dash = (score / 100) * c;
  const tone = score >= tgt ? "good" : score >= tgt - 8 ? "mid" : "low";
  const color = tone === "good" ? "#34d399" : tone === "mid" ? "#fbbf24" : "#f43f5e";

  return (
    <div className="flex flex-col items-center rounded-2xl border border-white/[0.06] bg-gradient-to-b from-white/[0.04] to-transparent p-4">
      <div className="relative h-[120px] w-[120px]">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
          <defs>
            <linearGradient id={`inn-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={color} />
              <stop offset="100%" stopColor={color} stopOpacity="0.45" />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
          <motion.circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke={`url(#inn-${uid})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            initial={{ strokeDasharray: `0 ${c}` }}
            animate={{ strokeDasharray: `${dash} ${c}` }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-2xl font-bold tabular-nums text-cx-fg">{score.toFixed(0)}%</span>
          <span className="text-[9px] uppercase tracking-wider text-cx-fgDim">in-network</span>
        </div>
      </div>
      <p className="mt-2 text-center text-[11px] text-cx-fgMuted">
        Target {tgt.toFixed(0)}%
        {gapPct != null ? (
          <span className={clsx("ml-1 font-mono", gapPct < 0 ? "text-rose-300" : "text-emerald-300")}>
            ({gapPct > 0 ? "+" : ""}
            {Number(gapPct).toFixed(1)}%)
          </span>
        ) : null}
      </p>
    </div>
  );
}

export function SiteOfCareDonut({ mix, source }) {
  const entries = Object.entries(mix || {});
  const total = entries.reduce((s, [, v]) => s + Number(v), 0) || 1;
  let acc = 0;
  const gradient =
    entries.length > 0
      ? entries
          .map(([site, v]) => {
            const start = (acc / total) * 100;
            acc += Number(v);
            const end = (acc / total) * 100;
            return `${SITE_COLORS[site] || "#94a3b8"} ${start}% ${end}%`;
          })
          .join(", ")
      : "rgba(255,255,255,0.08) 0% 100%";

  return (
    <div className="grid gap-4 md:grid-cols-[140px_1fr]">
      <div
        className="mx-auto h-32 w-32 rounded-full p-1"
        style={{ background: `conic-gradient(${gradient})` }}
      >
        <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-cx-deep/90 text-center">
          <Network className="mb-1 h-4 w-4 text-cx-accent" />
          <span className="text-[9px] uppercase tracking-wider text-cx-fgDim">site mix</span>
        </div>
      </div>
      <ul className="space-y-2">
        {entries.map(([site, v]) => (
          <li key={site} className="flex items-center gap-2 text-[12px]">
            <span className="h-2 w-2 rounded-full" style={{ background: SITE_COLORS[site] || "#94a3b8" }} />
            <span className="min-w-[2.5rem] text-cx-fgMuted">{site}</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
              <motion.div
                className="h-full rounded-full"
                style={{ background: SITE_COLORS[site] || "#94a3b8" }}
                initial={{ width: 0 }}
                animate={{ width: `${(Number(v) / total) * 100}%` }}
                transition={{ duration: 0.6 }}
              />
            </div>
            <span className="font-mono text-[11px] tabular-nums text-cx-fg">{(Number(v) * 100).toFixed(1)}%</span>
          </li>
        ))}
        {!entries.length ? <li className="text-[12px] text-cx-fgDim">No encounter mix in window.</li> : null}
      </ul>
      {source === "cost_metrics" ? (
        <p className="mt-2 text-[10px] text-cx-fgDim">Mix from latest cost metrics (encounters sparse in window).</p>
      ) : null}
    </div>
  );
}

export function PeerComparisonBars({ peerComparison, providerInn, providerOp }) {
  const peer = peerComparison?.peer_cohort || {};
  const peerInn = peer.median_in_network_pct;
  const peerOp = peer.median_op_share;
  const rows = [
    { label: "In-network %", provider: pct(providerInn), peer: peerInn != null ? pct(peerInn) : null, color: "#22d3ee" },
    { label: "OP share", provider: pct(providerOp), peer: peerOp != null ? pct(peerOp) : null, color: "#a78bfa" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-cx-fgDim">
        <Users className="h-3.5 w-3.5" />
        <span>
          Peer cohort: {peer.count ?? 0} providers
          {peerComparison?.specialty ? ` · ${peerComparison.specialty}` : ""}
          {peerComparison?.region_code ? ` · ${peerComparison.region_code}` : ""}
        </span>
      </div>
      {rows.map((row) => {
        const max = Math.max(row.provider, row.peer ?? 0, 1);
        return (
          <div key={row.label}>
            <p className="mb-1.5 text-[11px] text-cx-fgMuted">{row.label}</p>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="w-16 text-[10px] text-cx-fgDim">Provider</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                  <div className="h-full rounded-full" style={{ width: `${(row.provider / max) * 100}%`, background: row.color }} />
                </div>
                <span className="w-10 font-mono text-[10px] tabular-nums text-cx-fg">{row.provider.toFixed(0)}</span>
              </div>
              {row.peer != null ? (
                <div className="flex items-center gap-2">
                  <span className="w-16 text-[10px] text-cx-fgDim">Peer med</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full opacity-60"
                      style={{ width: `${(row.peer / max) * 100}%`, background: row.color }}
                    />
                  </div>
                  <span className="w-10 font-mono text-[10px] tabular-nums text-cx-fgMuted">{row.peer.toFixed(0)}</span>
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
      <div className="grid grid-cols-2 gap-2 text-[10px]">
        <div className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-2 py-1.5">
          <span className="text-cx-fgDim">In-network percentile</span>
          <p className="font-mono text-sm text-cx-accent">{peer.in_network_percentile ?? "—"}</p>
        </div>
        <div className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-2 py-1.5">
          <span className="text-cx-fgDim">OP share percentile</span>
          <p className="font-mono text-sm text-cx-accent">{peer.op_share_percentile ?? "—"}</p>
        </div>
      </div>
    </div>
  );
}

export function MonthlyTrendChart({ series, label }) {
  const pts = (series || []).map((s) => pct(s.in_network_pct ?? s.mix?.OP ?? 0));
  if (!pts.length) {
    return <p className="text-[12px] text-cx-fgDim">No trend points in window.</p>;
  }
  const max = Math.max(...pts, 1);
  const min = Math.min(...pts, 0);
  const d = pts
    .map((v, i) => {
      const x = (i / Math.max(pts.length - 1, 1)) * 100;
      const y = 90 - ((v - min) / Math.max(max - min, 1)) * 70;
      return `${i === 0 ? "M" : "L"}${x},${y}`;
    })
    .join(" ");

  return (
    <div>
      <p className="mb-2 text-[10px] uppercase tracking-wider text-cx-fgDim">{label}</p>
      <svg viewBox="0 0 100 100" className="h-28 w-full" preserveAspectRatio="none" aria-hidden>
        <path d={`${d} L100,100 L0,100 Z`} fill="rgba(34,211,238,0.12)" />
        <path d={d} fill="none" stroke="#22d3ee" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <div className="mt-1 flex justify-between text-[9px] text-cx-fgDim">
        <span>{series[0]?.month}</span>
        <span>{series[series.length - 1]?.month}</span>
      </div>
    </div>
  );
}

export function BenchmarkGapsTable({ benchmarks }) {
  const rows = benchmarks || [];
  if (!rows.length) return <p className="text-[12px] text-cx-fgDim">No benchmarks seeded.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[480px] border-collapse text-left text-[12px]">
        <thead>
          <tr className="border-b border-cx-line text-[10px] uppercase tracking-wider text-cx-fgDim">
            <th className="pb-2 pr-3 font-medium">Metric</th>
            <th className="pb-2 pr-3 font-medium">Target</th>
            <th className="pb-2 pr-3 font-medium">Actual</th>
            <th className="pb-2 font-medium">Gap</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => (
            <tr key={`${b.metric_key}-${b.segment}`} className="border-b border-cx-line/70">
              <td className="py-2 pr-3 text-cx-fg">{b.metric_key}</td>
              <td className="py-2 pr-3 font-mono text-cx-fgMuted">{Number(b.value).toFixed(3)}</td>
              <td className="py-2 pr-3 font-mono text-cx-fg">{b.actual != null ? Number(b.actual).toFixed(3) : "—"}</td>
              <td
                className={clsx(
                  "py-2 font-mono",
                  b.gap_pct == null ? "text-cx-fgDim" : b.gap_pct < 0 ? "text-rose-300" : "text-emerald-300",
                )}
              >
                {b.gap_pct != null ? `${b.gap_pct > 0 ? "+" : ""}${Number(b.gap_pct).toFixed(1)}%` : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const URGENCY_CLS = {
  high: "border-rose-400/30 bg-rose-500/10 text-rose-100",
  medium: "border-amber-400/30 bg-amber-500/10 text-amber-100",
  low: "border-emerald-400/30 bg-emerald-500/10 text-emerald-100",
};

export function NetworkRecommendations({ items }) {
  const list = items || [];
  if (!list.length) {
    return <p className="text-[12px] text-cx-fgDim">No pending network recommendations.</p>;
  }
  return (
    <ul className="space-y-2.5">
      {list.map((item, idx) => (
        <motion.li
          key={item.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: idx * 0.04 }}
          className="rounded-xl border border-white/[0.06] bg-gradient-to-r from-violet-500/[0.06] to-transparent p-3"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="text-[12px] font-medium text-cx-fg">{item.title}</p>
            <span className={clsx("rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase", URGENCY_CLS[item.urgency] || URGENCY_CLS.medium)}>
              {item.urgency}
            </span>
          </div>
          {item.narrative ? <p className="mt-1.5 text-[11px] leading-relaxed text-cx-fgMuted">{item.narrative}</p> : null}
          <div className="mt-2 flex flex-wrap gap-2 text-[10px] text-cx-fgDim">
            <span className="font-mono text-cx-accent">P {Number(item.priority_score).toFixed(1)}</span>
            <span>{item.owner_team}</span>
            {item.estimated_impact_usd ? <span>Impact ${item.estimated_impact_usd}</span> : null}
            {item.human_review_required ? <span className="text-cx-accent">HITL</span> : null}
          </div>
        </motion.li>
      ))}
    </ul>
  );
}

export function CostUtilizationPanel({ cost, steerage }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/[0.08] p-3">
        <p className="text-[9px] uppercase tracking-wider text-cyan-200/80">PMPM</p>
        <p className="font-mono text-lg text-cyan-50">{cost?.pmpm != null ? `$${Number(cost.pmpm).toFixed(0)}` : "—"}</p>
      </div>
      <div className="rounded-xl border border-violet-500/20 bg-violet-500/[0.08] p-3">
        <p className="text-[9px] uppercase tracking-wider text-violet-200/80">Per encounter</p>
        <p className="font-mono text-lg text-violet-50">
          {cost?.per_encounter != null ? `$${Number(cost.per_encounter).toFixed(0)}` : "—"}
        </p>
      </div>
      <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.08] p-3 sm:col-span-2">
        <div className="flex items-center gap-2">
          <DollarSign className="h-4 w-4 text-amber-200" />
          <p className="text-[9px] uppercase tracking-wider text-amber-200/80">Steerage opportunity</p>
        </div>
        <p className="mt-1 font-mono text-xl text-amber-50">
          ${Number(steerage?.estimated_steerage_usd || 0).toLocaleString()}
        </p>
        <p className="mt-1 text-[10px] text-amber-100/70">
          Gap to target {steerage?.gap_to_target_pct ?? 0}% · OON exposure ${Number(steerage?.oon_exposure_usd || 0).toLocaleString()}
        </p>
      </div>
    </div>
  );
}

export function ContractContextCard({ context }) {
  if (!context?.network?.name) {
    return <p className="text-[12px] text-cx-fgDim">No network contract context.</p>;
  }
  return (
    <div className="space-y-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
      <div className="flex items-start gap-3">
        <FileText className="mt-0.5 h-4 w-4 text-cx-accent" />
        <div>
          <p className="text-[13px] font-medium text-cx-fg">{context.network.name}</p>
          <p className="text-[11px] text-cx-fgMuted">{context.network.product_line || "Product line n/a"}</p>
        </div>
      </div>
      {context.contract?.name ? (
        <p className="text-[11px] text-cx-fgMuted">
          Contract: {context.contract.name}
          {context.contract.effective_from ? ` · effective ${context.contract.effective_from}` : ""}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2 text-[10px] text-cx-fgDim">
        {context.specialty ? <span>{context.specialty}</span> : null}
        {context.group ? <span>· {context.group}</span> : null}
      </div>
    </div>
  );
}

export function OperationalDrilldown({ operational }) {
  const facilities = operational?.encounters_by_facility || [];
  const oon = operational?.top_out_of_network_claims || [];
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <p className="mb-2 flex items-center gap-2 text-[10px] uppercase tracking-wider text-cx-fgDim">
          <Building2 className="h-3.5 w-3.5" />
          Encounters by facility
        </p>
        <ul className="space-y-2">
          {facilities.map((f) => (
            <li key={f.facility} className="flex items-center gap-2 text-[12px]">
              <span className="min-w-0 flex-1 truncate text-cx-fg">{f.facility}</span>
              <span className="font-mono text-cx-fgMuted">{f.encounters}</span>
              <span className="font-mono text-[10px] text-cx-accent">{(f.share * 100).toFixed(0)}%</span>
            </li>
          ))}
          {!facilities.length ? <li className="text-[12px] text-cx-fgDim">No facility encounters.</li> : null}
        </ul>
      </div>
      <div>
        <p className="mb-2 flex items-center gap-2 text-[10px] uppercase tracking-wider text-cx-fgDim">
          <AlertTriangle className="h-3.5 w-3.5" />
          Top out-of-network claims
        </p>
        <ul className="space-y-2">
          {oon.map((c) => (
            <li key={c.id} className="rounded-lg border border-rose-500/15 bg-rose-500/[0.06] px-2.5 py-2 text-[11px]">
              <p className="font-medium text-cx-fg">{c.claim_number}</p>
              <p className="text-cx-fgMuted">
                {c.service_from} · allowed ${Number(c.total_allowed).toLocaleString()}
              </p>
            </li>
          ))}
          {!oon.length ? <li className="text-[12px] text-cx-fgDim">No OON claims in window.</li> : null}
        </ul>
      </div>
    </div>
  );
}

export function AiInterventionPanel({ interventions, loading, onRefresh, llmProviders }) {
  if (loading) {
    return (
      <div className="flex items-center gap-2 text-[12px] text-cx-fgMuted">
        <Sparkles className="h-4 w-4 animate-pulse text-cx-accent" />
        Synthesizing network interventions…
      </div>
    );
  }
  if (!interventions) return null;

  const levers = interventions.intervention_levers || [];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-cx-accent" />
          <p className="text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">AI network interventions</p>
          {interventions.llm ? (
            <span className="rounded-full border border-cx-accent/30 bg-cx-accent/10 px-2 py-0.5 text-[9px] text-cx-accent">
              {interventions.provider || "LLM"}
            </span>
          ) : (
            <span className="rounded-full border border-white/10 px-2 py-0.5 text-[9px] text-cx-fgDim">Rules + template</span>
          )}
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="rounded-lg border border-cx-border px-3 py-1 text-[10px] uppercase tracking-wider text-cx-fgMuted hover:text-cx-fg"
        >
          Regenerate
        </button>
      </div>

      <div className="rounded-xl border border-cx-accent/20 bg-gradient-to-br from-cx-accent/10 to-transparent p-4">
        <p className="whitespace-pre-wrap text-[12px] leading-relaxed text-cx-fg">
          {interventions.executive_summary}
        </p>
      </div>

      <ul className="space-y-2">
        {levers.map((l, i) => (
          <li key={`${l.title}-${i}`} className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span
                className={clsx(
                  "rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase",
                  URGENCY_CLS[l.priority] || URGENCY_CLS.medium,
                )}
              >
                {l.priority}
              </span>
              <p className="text-[12px] font-medium text-cx-fg">{l.title}</p>
            </div>
            <p className="mt-1 text-[11px] text-cx-fgMuted">{l.detail}</p>
          </li>
        ))}
      </ul>

      {interventions.agent ? (
        <p className="text-[10px] text-cx-fgDim">
          Agent: {interventions.agent.agent} · confidence {interventions.agent.confidence}
        </p>
      ) : null}

      {llmProviders?.length ? (
        <p className="text-[10px] text-cx-fgDim">LLM providers available: {llmProviders.join(", ")}</p>
      ) : null}
    </div>
  );
}

export function CrossStepLinks() {
  return (
    <div className="flex flex-wrap gap-3 text-[11px]">
      <Link to="/coding-intensity-shift" className="inline-flex items-center gap-1 text-cx-accent hover:underline">
        Step 1 · Coding intensity <ArrowRight className="h-3 w-3" />
      </Link>
      <Link to="/digital" className="inline-flex items-center gap-1 text-cx-accent hover:underline">
        Step 3 · Digital deflection <ArrowRight className="h-3 w-3" />
      </Link>
      <Link to="/" className="inline-flex items-center gap-1 text-cx-accent hover:underline">
        Overview action queue <ArrowRight className="h-3 w-3" />
      </Link>
    </div>
  );
}

export function PerformanceIndexBadge({ value }) {
  const n = Number(value);
  const tone = n >= 0.8 ? "good" : n >= 0.65 ? "mid" : "low";
  const Icon = n >= 0.75 ? TrendingUp : TrendingDown;
  const cls =
    tone === "good"
      ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-100"
      : tone === "mid"
        ? "border-amber-400/30 bg-amber-500/10 text-amber-100"
        : "border-rose-400/30 bg-rose-500/10 text-rose-100";
  return (
    <span className={clsx("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-mono", cls)}>
      <Icon className="h-3.5 w-3.5" />
      Network index {Number.isFinite(n) ? n.toFixed(2) : "—"}
    </span>
  );
}

export function TargetChip({ target }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] text-cx-fgMuted">
      <Target className="h-3 w-3" />
      Target {(pct(target)).toFixed(0)}% in-network
    </span>
  );
}
