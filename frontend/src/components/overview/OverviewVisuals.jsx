import { useId } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  ClipboardList,
  Radar,
  Search,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import clsx from "clsx";

const OUTCOME_META = [
  { key: "cost_management_index", label: "Cost management", color: "#22d3ee", glow: "rgba(34,211,238,0.35)" },
  { key: "omni_channel_experience_index", label: "Omni-channel experience", color: "#a78bfa", glow: "rgba(167,139,250,0.35)" },
  { key: "network_performance_index", label: "Network performance", color: "#34d399", glow: "rgba(52,211,153,0.35)" },
  { key: "value_based_care_quality_index", label: "Value-based care quality", color: "#fbbf24", glow: "rgba(251,191,36,0.35)" },
];

function pct(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return n <= 1 ? n * 100 : n;
}

export function OutcomeGauge({ label, value, color, delay = 0 }) {
  const uid = useId().replace(/:/g, "");
  const score = pct(value);
  const r = 36;
  const stroke = 8;
  const c = 2 * Math.PI * r;
  const dash = (score / 100) * c;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.45 }}
      className="flex flex-col items-center rounded-2xl border border-white/[0.06] bg-gradient-to-b from-white/[0.05] to-transparent p-3"
    >
      <div className="relative h-[92px] w-[92px]">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
          <defs>
            <linearGradient id={`og-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={color} stopOpacity="0.95" />
              <stop offset="100%" stopColor={color} stopOpacity="0.45" />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
          <motion.circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke={`url(#og-${uid})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            initial={{ strokeDasharray: `0 ${c}` }}
            animate={{ strokeDasharray: `${dash} ${c}` }}
            transition={{ delay: delay + 0.15, duration: 0.8, ease: "easeOut" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-lg font-semibold tabular-nums text-cx-fg">{score.toFixed(0)}</span>
          <span className="text-[8px] uppercase tracking-wider text-cx-fgDim">idx</span>
        </div>
      </div>
      <p className="mt-2 text-center text-[10px] font-medium leading-snug text-cx-fgMuted">{label}</p>
    </motion.div>
  );
}

export function OutcomeRadar({ outcomes }) {
  const values = OUTCOME_META.map((m) => pct(outcomes?.[m.key] ?? 0) / 100);
  const cx = 120;
  const cy = 120;
  const maxR = 78;
  const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
  const pts = values.map((v, i) => {
    const a = angles[i];
    const r = maxR * Math.max(0.12, v);
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
  const poly = pts.map((p) => p.join(",")).join(" ");
  const grid = [0.25, 0.5, 0.75, 1].map((scale) =>
    angles
      .map((a) => {
        const r = maxR * scale;
        return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
      })
      .join(" "),
  );

  return (
    <div className="relative rounded-2xl border border-cx-border/60 bg-gradient-to-br from-cyan-500/[0.06] via-transparent to-violet-500/[0.08] p-4">
      <div className="mb-2 flex items-center gap-2">
        <Radar className="h-4 w-4 text-cx-accent" strokeWidth={1.75} />
        <p className="text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Strategic balance</p>
      </div>
      <svg viewBox="0 0 240 240" className="mx-auto h-52 w-full max-w-[280px]" aria-hidden>
        {grid.map((g, idx) => (
          <polygon key={g} points={g} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" opacity={0.4 + idx * 0.15} />
        ))}
        {angles.map((a, i) => (
          <line
            key={OUTCOME_META[i].key}
            x1={cx}
            y1={cy}
            x2={cx + maxR * Math.cos(a)}
            y2={cy + maxR * Math.sin(a)}
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="1"
          />
        ))}
        <motion.polygon
          points={poly}
          fill="rgba(34,211,238,0.18)"
          stroke="#22d3ee"
          strokeWidth="2"
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          style={{ transformOrigin: `${cx}px ${cy}px` }}
          transition={{ duration: 0.6 }}
        />
        {pts.map((p, i) => (
          <circle key={OUTCOME_META[i].key} cx={p[0]} cy={p[1]} r="4" fill={OUTCOME_META[i].color} />
        ))}
      </svg>
      <div className="mt-1 grid grid-cols-2 gap-1 text-[9px] text-cx-fgDim">
        {OUTCOME_META.map((m) => (
          <span key={m.key} className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: m.color }} />
            {m.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function OutcomeBars({ outcomes }) {
  const max = 100;
  return (
    <div className="space-y-3">
      {OUTCOME_META.map((m, idx) => {
        const score = pct(outcomes?.[m.key] ?? 0);
        const w = Math.min(100, (score / max) * 100);
        return (
          <div key={m.key}>
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="text-cx-fgMuted">{m.label}</span>
              <span className="font-mono tabular-nums text-cx-fg">{score.toFixed(0)}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
              <motion.div
                className="h-full rounded-full"
                style={{ background: `linear-gradient(90deg, ${m.color}99, ${m.color})`, boxShadow: `0 0 12px ${m.glow}` }}
                initial={{ width: 0 }}
                animate={{ width: `${w}%` }}
                transition={{ delay: idx * 0.08, duration: 0.7, ease: "easeOut" }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function OperationalPulse({ summary }) {
  const slices = [
    { label: "Alerts", value: summary?.open_alerts ?? 0, color: "#f43f5e" },
    { label: "Recommendations", value: summary?.pending_recommendations ?? 0, color: "#22d3ee" },
    { label: "Investigations", value: summary?.open_investigations ?? 0, color: "#a78bfa" },
  ];
  const total = slices.reduce((s, x) => s + x.value, 0) || 1;
  let acc = 0;
  const gradient = slices
    .map((s) => {
      const start = (acc / total) * 100;
      acc += s.value;
      const end = (acc / total) * 100;
      return `${s.color} ${start}% ${end}%`;
    })
    .join(", ");

  const effectiveness = summary?.intervention_effectiveness || {};
  const costAvoid = pct(effectiveness.avg_cost_avoidance_proxy ?? 0.12);
  const adoption = pct(effectiveness.adoption_lift_proxy ?? 0.08);

  return (
    <div className="grid gap-4 md:grid-cols-[140px_1fr]">
      <div className="flex flex-col items-center justify-center">
        <div
          className="relative h-32 w-32 rounded-full p-1"
          style={{ background: total > 0 ? `conic-gradient(${gradient})` : "rgba(255,255,255,0.08)" }}
        >
          <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-cx-deep/90 text-center">
            <Activity className="mb-1 h-4 w-4 text-cx-accent" />
            <span className="font-mono text-xl font-semibold text-cx-fg">{total}</span>
            <span className="text-[9px] uppercase tracking-wider text-cx-fgDim">open items</span>
          </div>
        </div>
      </div>
      <div className="space-y-3">
        {slices.map((s) => (
          <div key={s.label} className="flex items-center gap-3">
            <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
            <span className="min-w-[7.5rem] text-[11px] text-cx-fgMuted">{s.label}</span>
            <span className="font-mono text-sm tabular-nums text-cx-fg">{s.value}</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full"
                style={{ width: `${(s.value / total) * 100}%`, background: s.color }}
              />
            </div>
          </div>
        ))}
        <div className="mt-2 grid grid-cols-2 gap-2 border-t border-white/[0.06] pt-3">
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.08] px-2.5 py-2">
            <p className="text-[9px] uppercase tracking-wider text-emerald-200/80">Cost avoidance</p>
            <p className="font-mono text-sm text-emerald-100">{costAvoid.toFixed(1)}%</p>
          </div>
          <div className="rounded-xl border border-violet-500/20 bg-violet-500/[0.08] px-2.5 py-2">
            <p className="text-[9px] uppercase tracking-wider text-violet-200/80">Adoption lift</p>
            <p className="font-mono text-sm text-violet-100">{adoption.toFixed(1)}%</p>
          </div>
        </div>
      </div>
    </div>
  );
}

const SEV = {
  high: { bar: "from-rose-500 to-orange-400", badge: "border-rose-400/40 bg-rose-500/15 text-rose-100" },
  medium: { bar: "from-amber-500 to-yellow-400", badge: "border-amber-400/40 bg-amber-500/15 text-amber-100" },
  low: { bar: "from-emerald-500 to-cyan-400", badge: "border-emerald-400/40 bg-emerald-500/15 text-emerald-100" },
};

export function AnomalyFeed({ items }) {
  const list = items || [];
  if (!list.length) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-cx-border/80 py-10 text-center">
        <Sparkles className="mb-2 h-8 w-8 text-cx-fgDim/40" strokeWidth={1.5} />
        <p className="text-[13px] text-cx-fgDim">No recent anomalies in scope.</p>
      </div>
    );
  }

  return (
    <ul className="space-y-2.5">
      {list.map((a, idx) => {
        const sev = SEV[a.severity] || SEV.medium;
        return (
          <motion.li
            key={a.id}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.05 }}
            className="overflow-hidden rounded-xl border border-cx-border/70 bg-gradient-to-r from-white/[0.04] to-transparent"
          >
            <div className={clsx("h-1 w-full bg-gradient-to-r", sev.bar)} />
            <div className="flex items-start gap-3 px-3 py-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-cx-accent2" strokeWidth={1.75} />
              <div className="min-w-0 flex-1">
                <p className="text-[12px] leading-snug text-cx-fg">{a.title}</p>
                <p className="mt-0.5 text-[10px] uppercase tracking-wider text-cx-fgDim">{a.source || "signal"}</p>
              </div>
              <span className={clsx("shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase", sev.badge)}>
                {a.severity}
              </span>
            </div>
          </motion.li>
        );
      })}
    </ul>
  );
}

const URGENCY_CLS = {
  high: "text-rose-200 border-rose-400/30 bg-rose-500/10",
  medium: "text-amber-100 border-amber-400/30 bg-amber-500/10",
  low: "text-emerald-100 border-emerald-400/30 bg-emerald-500/10",
};

export function ActionQueueVisual({ items }) {
  const list = (items || []).slice(0, 12);
  const maxP = Math.max(...list.map((i) => Number(i.priority) || 0), 1);

  if (!list.length) {
    return <p className="text-[13px] text-cx-fgDim">Action queue is empty.</p>;
  }

  return (
    <ul className="space-y-2">
      {list.map((item, idx) => {
        const p = Number(item.priority) || 0;
        const w = (p / maxP) * 100;
        const urg = URGENCY_CLS[item.urgency] || URGENCY_CLS.medium;
        return (
          <motion.li
            key={item.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.03 }}
            className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-start gap-2">
                <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-cx-accent" strokeWidth={1.75} />
                <p className="text-[12px] leading-snug text-cx-fg">{item.title}</p>
              </div>
              <span className={clsx("rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase", urg)}>
                {item.urgency}
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-500/80 to-violet-500/90"
                  initial={{ width: 0 }}
                  animate={{ width: `${w}%` }}
                  transition={{ delay: 0.1 + idx * 0.04, duration: 0.5 }}
                />
              </div>
              <span className="font-mono text-[11px] tabular-nums text-cx-accent">{p.toFixed(1)}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-[10px] text-cx-fgDim">
              <span className="inline-flex items-center gap-1">
                <Search className="h-3 w-3" />
                {item.owner_team}
              </span>
              {item.human_review_required ? (
                <span className="rounded border border-cx-accent/30 bg-cx-accent/10 px-1.5 py-0.5 text-cx-accent">HITL</span>
              ) : null}
            </div>
          </motion.li>
        );
      })}
    </ul>
  );
}

export function KpiHeroCard({ label, value, hint, accent, icon: Icon, delay = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4 }}
      className={clsx(
        "relative overflow-hidden rounded-2xl border p-4 shadow-innerSoft",
        accent
          ? "border-cx-accent/30 bg-gradient-to-br from-cx-accent/15 via-cx-panel/40 to-cx-deep/60"
          : "border-cx-border/80 bg-gradient-to-br from-white/[0.05] to-cx-deep/50",
      )}
    >
      <div className="pointer-events-none absolute -right-4 -top-4 h-20 w-20 rounded-full bg-cx-accent/10 blur-2xl" />
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">{label}</p>
          <p className={clsx("mt-1 font-display text-3xl font-semibold tracking-tight", accent ? "text-cx-accent" : "text-cx-fg")}>
            {value}
          </p>
          {hint ? <p className="mt-1 text-[11px] text-cx-fgDim">{hint}</p> : null}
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

export function TrendSparkline() {
  const pts = [12, 18, 15, 22, 28, 24, 32, 30, 38, 42];
  const max = Math.max(...pts);
  const d = pts
    .map((v, i) => {
      const x = (i / (pts.length - 1)) * 100;
      const y = 100 - (v / max) * 80 - 10;
      return `${i === 0 ? "M" : "L"}${x},${y}`;
    })
    .join(" ");
  return (
    <div className="mt-3 flex items-end gap-2">
      <svg viewBox="0 0 100 100" className="h-10 w-24 opacity-80" preserveAspectRatio="none" aria-hidden>
        <path d={`${d} L100,100 L0,100 Z`} fill="url(#spark-fill)" opacity="0.35" />
        <path d={d} fill="none" stroke="#22d3ee" strokeWidth="2" strokeLinecap="round" />
        <defs>
          <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="transparent" />
          </linearGradient>
        </defs>
      </svg>
      <span className="flex items-center gap-1 text-[10px] text-emerald-300/90">
        <TrendingUp className="h-3 w-3" />
        stable ops
      </span>
    </div>
  );
}
