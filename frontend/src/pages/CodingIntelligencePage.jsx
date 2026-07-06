import { useEffect, useId, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useOutletContext } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Eye,
  FlaskConical,
  GitCompare,
  Gavel,
  GraduationCap,
  Landmark,
  Layers,
  Link2,
  Phone,
  RefreshCw,
  Scale,
  ScanLine,
  ScrollText,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { GlassPanel } from "../components/GlassPanel";
import { JsonBlock } from "../components/JsonBlock";
import { LoadingBar } from "../components/LoadingBar";
import { api } from "../lib/api";

function Section({ id, icon: Icon, eyebrow, title, children, className = "" }) {
  return (
    <section id={id} className={`scroll-mt-24 ${className}`}>
      <GlassPanel>
        <div className="mb-4 flex items-start gap-3">
          {Icon && (
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cx-border bg-white/[0.03] text-cx-accent">
              <Icon className="h-4 w-4" strokeWidth={1.75} />
            </span>
          )}
          <div>
            <p className="text-2xs font-medium uppercase tracking-[0.2em] text-cx-fgDim">{eyebrow}</p>
            <h2 className="font-display text-lg font-semibold tracking-tight text-cx-fg">{title}</h2>
          </div>
        </div>
        {children}
      </GlassPanel>
    </section>
  );
}

function ScoreChip({ label, value, tone = "default" }) {
  const toneCls =
    tone === "high"
      ? "border-cx-danger/40 text-cx-danger"
      : tone === "ok"
        ? "border-emerald-500/35 text-emerald-200"
        : "border-cx-border text-cx-fg";
  return (
    <div className={`rounded-xl border px-3 py-2 ${toneCls}`}>
      <p className="text-2xs uppercase tracking-wider text-cx-fgDim">{label}</p>
      <p className="font-mono text-sm font-medium tabular-nums">{value}</p>
    </div>
  );
}

const DRIFT_CODE_CHIP = [
  "border-sky-400/40 bg-sky-500/[0.12] text-sky-100",
  "border-violet-400/40 bg-violet-500/[0.12] text-violet-100",
  "border-amber-400/40 bg-amber-500/[0.12] text-amber-100",
  "border-emerald-400/40 bg-emerald-500/[0.12] text-emerald-100",
  "border-fuchsia-400/40 bg-fuchsia-500/[0.12] text-fuchsia-100",
];

/** Month × intensity × mix — visual hierarchy for drift review */
function DriftMonthlyTable({ drift }) {
  const series = drift?.monthly_series || [];
  const maxI = Math.max(...series.map((r) => Number(r.intensity_proxy) || 0), 1e-9);
  const maxAllowed = Math.max(
    ...series.map((r) => {
      const t = String(r.total_allowed ?? "").replace(/,/g, "");
      const n = Number.parseFloat(t);
      return Number.isFinite(n) ? n : 0;
    }),
    1e-6,
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-cx-border/50 bg-gradient-to-br from-white/[0.04] via-transparent to-violet-500/[0.04] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] bg-gradient-to-r from-cyan-500/[0.14] via-violet-500/[0.1] to-fuchsia-500/[0.08] px-4 py-2.5">
        <div>
          <p className="text-2xs font-semibold uppercase tracking-[0.18em] text-cx-fgDim">Monthly series</p>
          <p className="text-[11px] text-cx-fgMuted">Allowed ÷ units · top CPT share per month</p>
        </div>
        <span className="rounded-full border border-white/10 bg-black/20 px-2.5 py-0.5 font-mono text-[10px] text-cyan-200/90">
          {series.length} mo
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-left text-[12px]">
          <thead>
            <tr className="text-2xs uppercase tracking-[0.12em] text-cyan-100/80">
              <th className="px-3 py-2.5 pl-4 font-semibold">Calendar</th>
              <th className="px-3 py-2.5 font-semibold">Intensity</th>
              <th className="px-3 py-2.5 font-semibold">Allowed</th>
              <th className="px-3 py-2.5 pr-4 font-semibold">Procedure mix</th>
            </tr>
          </thead>
          <tbody>
            {series.map((row, idx) => {
              const raw = Number(row.intensity_proxy) || 0;
              const pct = Math.min(100, (raw / maxI) * 100);
              const allowedNum = Number.parseFloat(String(row.total_allowed ?? "").replace(/,/g, ""));
              const allowBar = Number.isFinite(allowedNum) ? Math.min(100, (allowedNum / maxAllowed) * 100) : 0;
              const stripe = idx % 2 === 0 ? "bg-white/[0.02]" : "bg-violet-500/[0.03]";
              return (
                <tr
                  key={row.month}
                  className={`border-b border-white/[0.04] transition-colors hover:bg-white/[0.06] ${stripe}`}
                >
                  <td className="px-3 py-2.5 pl-4 align-middle">
                    <span className="inline-flex items-center rounded-lg border border-violet-500/25 bg-violet-500/[0.08] px-2 py-0.5 font-mono text-[11px] tabular-nums text-violet-100 ring-1 ring-inset ring-white/5">
                      {row.month}
                    </span>
                  </td>
                  <td className="max-w-[200px] px-3 py-2.5 align-middle">
                    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2">
                      <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-cyan-100">
                        {row.intensity_proxy}
                      </span>
                      <div
                        className="h-2 min-w-[4rem] flex-1 overflow-hidden rounded-full bg-black/30 ring-1 ring-cyan-500/15"
                        title={`${pct.toFixed(0)}% of peak in this window`}
                      >
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-cyan-500/85 via-sky-400/75 to-violet-400/70 shadow-[0_0_12px_rgba(34,211,238,0.25)]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 align-middle">
                    <div className="flex flex-col gap-1">
                      <span className="font-mono text-[11px] text-amber-100/95 tabular-nums">{row.total_allowed}</span>
                      <div className="h-1 max-w-[7rem] overflow-hidden rounded-full bg-black/25 ring-1 ring-amber-500/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-500/70 to-orange-400/60"
                          style={{ width: `${allowBar}%` }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 pr-4 align-middle">
                    <div className="flex flex-wrap gap-1">
                      {row.top_procedure_shares && Object.keys(row.top_procedure_shares).length > 0 ? (
                        Object.entries(row.top_procedure_shares).map(([c, p], i) => (
                          <span
                            key={c}
                            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] leading-tight ${DRIFT_CODE_CHIP[i % DRIFT_CODE_CHIP.length]}`}
                          >
                            <span className="font-semibold">{c}</span>
                            <span className="opacity-85">{(Number(p) * 100).toFixed(0)}%</span>
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-cx-fgDim">—</span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Month-over-month intensity delta — warm / cool by direction */
function DriftMoMTable({ drift }) {
  const rows = drift?.month_over_month || [];
  if (!rows.length) return null;

  return (
    <div className="overflow-hidden rounded-2xl border border-cx-border/50 bg-gradient-to-br from-white/[0.03] via-transparent to-amber-500/[0.05] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] bg-gradient-to-r from-amber-500/[0.12] via-rose-500/[0.08] to-transparent px-4 py-2.5">
        <div>
          <p className="text-2xs font-semibold uppercase tracking-[0.18em] text-cx-fgDim">Month-over-month</p>
          <p className="text-[11px] text-cx-fgMuted">Intensity proxy change vs prior month</p>
        </div>
        <GitCompare className="h-4 w-4 text-amber-300/70" strokeWidth={1.75} />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[360px] border-collapse text-left text-[12px]">
          <thead>
            <tr className="text-2xs uppercase tracking-[0.12em] text-amber-100/75">
              <th className="px-3 py-2.5 pl-4 font-semibold">From</th>
              <th className="px-3 py-2.5 font-semibold">To</th>
              <th className="px-3 py-2.5 pr-4 font-semibold">Δ intensity</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => {
              const d = Number(r.intensity_proxy_delta_pct);
              const up = d > 0;
              const down = d < 0;
              const stripe = idx % 2 === 0 ? "bg-white/[0.02]" : "bg-amber-500/[0.04]";
              return (
                <tr
                  key={`${r.from}-${r.to}`}
                  className={`border-b border-white/[0.04] transition-colors hover:bg-white/[0.06] ${stripe}`}
                >
                  <td className="px-3 py-2 pl-4 font-mono text-[11px] text-cx-fgMuted">{r.from}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-cx-fg">{r.to}</td>
                  <td className="px-3 py-2 pr-4">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 font-mono text-[11px] font-semibold tabular-nums ${
                        up
                          ? "border-rose-400/35 bg-rose-500/[0.14] text-rose-100 shadow-[0_0_16px_rgba(244,63,94,0.12)]"
                          : down
                            ? "border-emerald-400/35 bg-emerald-500/[0.12] text-emerald-100 shadow-[0_0_14px_rgba(52,211,153,0.1)]"
                            : "border-white/10 bg-white/[0.05] text-cx-fgMuted"
                      }`}
                    >
                      {up ? <TrendingUp className="h-3.5 w-3.5 opacity-90" strokeWidth={2} /> : null}
                      {down ? <TrendingDown className="h-3.5 w-3.5 opacity-90" strokeWidth={2} /> : null}
                      {d > 0 ? "+" : ""}
                      {r.intensity_proxy_delta_pct}%
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DriftSectionTables({ drift }) {
  return (
    <div className="space-y-5">
      <DriftMonthlyTable drift={drift} />
      <DriftMoMTable drift={drift} />
    </div>
  );
}

function formatIsoHuman(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(iso);
  }
}

function shortClaimId(id) {
  if (!id || typeof id !== "string") return "—";
  return id.length > 14 ? `${id.slice(0, 10)}…` : id;
}

function adjudicationTypePresentation(eventType) {
  const t = (eventType || "").toLowerCase();
  const map = {
    denied: {
      label: "Denied",
      chip: "border-rose-400/45 bg-rose-500/[0.16] text-rose-50 shadow-[0_0_20px_rgba(244,63,94,0.12)]",
    },
    pended: {
      label: "Pended",
      chip: "border-amber-400/45 bg-amber-500/[0.14] text-amber-50",
    },
    appealed: {
      label: "Appealed",
      chip: "border-violet-400/45 bg-violet-500/[0.15] text-violet-50",
    },
    appeal_overturn: {
      label: "Appeal overturn",
      chip: "border-emerald-400/45 bg-emerald-500/[0.14] text-emerald-50",
    },
    reimbursement_changed: {
      label: "Reimbursement change",
      chip: "border-cyan-400/45 bg-cyan-500/[0.14] text-cyan-50",
    },
    submitted: {
      label: "Submitted",
      chip: "border-slate-400/35 bg-slate-600/[0.2] text-slate-100",
    },
  };
  if (map[t]) return map[t];
  const pretty = t
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return {
    label: pretty || "Event",
    chip: "border-white/12 bg-white/[0.06] text-cx-fgMuted",
  };
}

const ADJ_EVENT_ORDER = ["denied", "pended", "appealed", "appeal_overturn", "reimbursement_changed", "submitted"];

/** Denial / pend / appeal timeline — summary chips + detailed table */
function AdjudicationLinkagePanel({ linkage }) {
  const events = linkage?.recent_events || [];
  const summary = linkage?.summary;
  let byType =
    summary?.by_event_type && typeof summary.by_event_type === "object" ? { ...summary.by_event_type } : {};
  if (!Object.keys(byType).length && events.length) {
    byType = events.reduce((acc, e) => {
      const k = e.event_type || "unknown";
      acc[k] = (acc[k] || 0) + 1;
      return acc;
    }, {});
  }
  const total = summary?.total ?? events.length;

  const orderedKeys = [
    ...ADJ_EVENT_ORDER.filter((k) => k in byType && byType[k] > 0),
    ...Object.keys(byType).filter((k) => !ADJ_EVENT_ORDER.includes(k)).sort(),
  ];

  if (!events.length) {
    return (
      <div className="rounded-2xl border border-dashed border-rose-500/25 bg-gradient-to-br from-rose-500/[0.06] via-transparent to-violet-500/[0.04] p-5 text-[13px] leading-relaxed text-cx-fgMuted ring-1 ring-inset ring-white/[0.04]">
        <p className="font-medium text-cx-fg">No adjudication events for this provider</p>
        <p className="mt-2">
          Lifecycle rows (deny, pend, appeal) show here when present. After a fresh seed, sample events attach to Sarah
          Chen&apos;s anchor claims.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-cx-border/50 bg-gradient-to-r from-rose-500/[0.1] via-amber-500/[0.08] to-violet-500/[0.08] p-4 ring-1 ring-inset ring-white/[0.05]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-2xs font-semibold uppercase tracking-[0.2em] text-cx-fgDim">Lifecycle snapshot</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-cx-fg">{total}</p>
            <p className="text-[11px] text-cx-fgDim">recent events (newest first)</p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {orderedKeys.map((k) => {
              const meta = adjudicationTypePresentation(k);
              const n = byType[k] ?? 0;
              return (
                <span
                  key={k}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${meta.chip}`}
                >
                  <span>{meta.label}</span>
                  <span className="font-mono tabular-nums opacity-90">{n}</span>
                </span>
              );
            })}
          </div>
        </div>
        <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-black/25 ring-1 ring-white/10">
          {orderedKeys.map((k) => {
            const n = byType[k] ?? 0;
            if (!n || total <= 0) return null;
            const w = (n / total) * 100;
            const bar =
              k === "denied"
                ? "bg-rose-500/90"
                : k === "pended"
                  ? "bg-amber-400/85"
                  : k === "appealed"
                    ? "bg-violet-500/85"
                    : k === "appeal_overturn"
                      ? "bg-emerald-500/80"
                      : "bg-cyan-500/75";
            return (
              <div
                key={`bar-${k}`}
                className={`${bar} min-w-[3px] transition-[width]`}
                style={{ width: `${w}%` }}
                title={`${k}: ${n}`}
              />
            );
          })}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-cx-border/50 bg-gradient-to-br from-white/[0.03] to-transparent shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
        <div className="border-b border-white/[0.06] bg-gradient-to-r from-rose-500/[0.12] to-violet-500/[0.1] px-4 py-2.5">
          <p className="text-2xs font-semibold uppercase tracking-[0.18em] text-cx-fgDim">Event detail</p>
          <p className="text-[11px] text-cx-fgMuted">Claim, adjudication stage, payer reason / internal code</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-[12px]">
            <thead>
              <tr className="text-2xs uppercase tracking-[0.12em] text-rose-100/75">
                <th className="px-3 py-2.5 pl-4 font-semibold">Stage</th>
                <th className="px-3 py-2.5 font-semibold">When</th>
                <th className="px-3 py-2.5 font-semibold">Claim</th>
                <th className="px-3 py-2.5 pr-4 font-semibold">Reason / code</th>
              </tr>
            </thead>
            <tbody>
              {events.slice(0, 14).map((e, i) => {
                const meta = adjudicationTypePresentation(e.event_type);
                const stripe = i % 2 === 0 ? "bg-white/[0.02]" : "bg-violet-500/[0.03]";
                return (
                  <tr
                    key={`${e.claim_id}-${e.occurred_at}-${i}`}
                    className={`border-b border-white/[0.04] transition-colors hover:bg-white/[0.06] ${stripe}`}
                  >
                    <td className="px-3 py-2.5 pl-4 align-middle">
                      <span
                        className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${meta.chip}`}
                      >
                        {meta.label}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 align-middle font-mono text-[11px] text-sky-100/90">
                      {formatIsoHuman(e.occurred_at)}
                    </td>
                    <td className="px-3 py-2.5 align-middle">
                      <span className="font-mono text-[10px] text-violet-200/95" title={e.claim_id}>
                        {shortClaimId(e.claim_id)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 pr-4 align-middle">
                      <span className="inline-flex rounded-md border border-white/10 bg-black/20 px-2 py-0.5 font-mono text-[11px] text-amber-100/90">
                        {e.reason_code?.trim() ? e.reason_code : "—"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

const CODING_REC_META = {
  coding_provider_outreach: {
    actionLabel: "Provider outreach",
    blurb: "Structured touchpoint on documentation, coding, and alignment with policy.",
    accent: "violet",
    Icon: Phone,
  },
  coding_monitor: {
    actionLabel: "Watch-list monitoring",
    blurb: "Track intensity and mix after fee, benefit, or system changes.",
    accent: "cyan",
    Icon: Eye,
  },
  coding_education: {
    actionLabel: "Coding education",
    blurb: "Targeted education on E/M, modifiers, or bundling for this pattern.",
    accent: "emerald",
    Icon: GraduationCap,
  },
  coding_targeted_audit: {
    actionLabel: "Targeted chart audit",
    blurb: "Sample claims for clinical and coding consistency.",
    accent: "amber",
    Icon: Search,
  },
  coding_prepay_review: {
    actionLabel: "Prepay / front-end review",
    blurb: "Hold or route high-risk claims before payment.",
    accent: "rose",
    Icon: ClipboardCheck,
  },
  coding_policy_review: {
    actionLabel: "Policy & benefit review",
    blurb: "Clarify or tighten policy language driving repeat behavior.",
    accent: "fuchsia",
    Icon: ScrollText,
  },
  coding_siu_escalation: {
    actionLabel: "SIU / program integrity",
    blurb: "Escalate when financial lift persists without utilization lift.",
    accent: "orange",
    Icon: ShieldAlert,
  },
  coding_peer_review: {
    actionLabel: "Peer comparison review",
    blurb: "Compare coding profile to specialty peers and benchmarks.",
    accent: "sky",
    Icon: Users,
  },
};

function urgencyPresentation(u) {
  const x = (u || "").toLowerCase();
  if (x === "critical") return "border-rose-400/40 bg-rose-500/[0.15] text-rose-100";
  if (x === "high") return "border-amber-400/40 bg-amber-500/[0.14] text-amber-100";
  if (x === "medium") return "border-sky-400/35 bg-sky-500/[0.12] text-sky-100";
  if (x === "low") return "border-slate-400/30 bg-slate-600/[0.15] text-slate-200";
  return "border-white/10 bg-white/[0.06] text-cx-fgMuted";
}

function accentCardBorder(accent) {
  const m = {
    violet: "border-violet-500/35 hover:border-violet-400/45",
    cyan: "border-cyan-500/35 hover:border-cyan-400/45",
    emerald: "border-emerald-500/35 hover:border-emerald-400/45",
    amber: "border-amber-500/35 hover:border-amber-400/45",
    rose: "border-rose-500/35 hover:border-rose-400/45",
    fuchsia: "border-fuchsia-500/35 hover:border-fuchsia-400/45",
    orange: "border-orange-500/35 hover:border-orange-400/45",
    sky: "border-sky-500/35 hover:border-sky-400/45",
  };
  return m[accent] || "border-cx-border/60 hover:border-cx-borderStrong";
}

function accentHeaderBg(accent) {
  const m = {
    violet: "from-violet-500/[0.2] to-transparent",
    cyan: "from-cyan-500/[0.18] to-transparent",
    emerald: "from-emerald-500/[0.18] to-transparent",
    amber: "from-amber-500/[0.18] to-transparent",
    rose: "from-rose-500/[0.18] to-transparent",
    fuchsia: "from-fuchsia-500/[0.18] to-transparent",
    orange: "from-orange-500/[0.18] to-transparent",
    sky: "from-sky-500/[0.18] to-transparent",
  };
  return m[accent] || "from-white/[0.08] to-transparent";
}

function recommendationMeta(r) {
  return (
    CODING_REC_META[r.rec_type] || {
      actionLabel: (r.rec_type || "action")
        .replace(/^coding_/, "")
        .replace(/_/g, " "),
      blurb: "Deterministic next-best action from the coding rules engine.",
      accent: "sky",
      Icon: Sparkles,
    }
  );
}

/** Single action card — used in tabbed queue */
function RecommendationActionCard({ r, maxPriority }) {
  const meta = recommendationMeta(r);
  const Icon = meta.Icon;
  const pct = Math.min(100, (Number(r.priority_score) / maxPriority) * 100);
  const confPct = Math.min(100, Math.max(0, (Number(r.confidence) || 0) * 100));
  const narrative =
    (r.narrative && String(r.narrative).trim()) ||
    `${meta.blurb} Review title: ${r.title || "Recommendation"}.`;

  return (
    <div
      className={`overflow-hidden rounded-2xl border bg-gradient-to-br from-white/[0.05] via-white/[0.02] to-cx-deep/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors ${accentCardBorder(meta.accent)}`}
    >
      <div
        className={`flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] bg-gradient-to-r ${accentHeaderBg(meta.accent)} px-4 py-3`}
      >
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-cx-deep/50 text-cx-fg">
            <Icon className="h-5 w-5 opacity-90" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-white/10 bg-cx-deep/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-cx-fgMuted">
                {meta.actionLabel}
              </span>
              <span className="font-mono text-[10px] text-cx-fgDim">{r.rec_type}</span>
              {r.human_review_required ? (
                <span className="rounded-full border border-amber-400/35 bg-amber-500/[0.15] px-2 py-0.5 text-[10px] font-medium text-amber-100">
                  HITL required
                </span>
              ) : null}
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-medium capitalize ${
                  r.status === "pending"
                    ? "border-sky-400/35 bg-sky-500/15 text-sky-100"
                    : "border-white/12 bg-white/[0.06] text-cx-fgMuted"
                }`}
              >
                {r.status || "pending"}
              </span>
            </div>
            <p className="mt-2 text-[15px] font-semibold leading-snug text-cx-fg">{r.title}</p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1 text-right">
          <span className="text-2xs uppercase tracking-wider text-cx-fgDim">Priority score</span>
          <span className="font-mono text-xl font-bold tabular-nums text-cx-fg">{Number(r.priority_score).toFixed(0)}</span>
          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-white/[0.08] ring-1 ring-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500/90 via-fuchsia-500/80 to-cyan-400/80"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="space-y-3 px-4 py-3">
        <p className="text-[13px] leading-relaxed text-cx-fgMuted">{narrative}</p>
        <p className="text-[11px] leading-snug text-cx-fgDim">
          <span className="font-medium text-cx-fgDim/90">Why this action:</span> {meta.blurb}
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-white/[0.06] pt-3 text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-cx-fgMuted">
            <span className="text-2xs uppercase text-cx-fgDim">Confidence</span>
            <span className="font-mono text-cyan-100/90">{confPct.toFixed(0)}%</span>
            <span className="inline-block h-1.5 w-16 overflow-hidden rounded-full bg-white/[0.08] align-middle ring-1 ring-cyan-500/15">
              <span
                className="block h-full rounded-full bg-gradient-to-r from-cyan-500/80 to-sky-400/70"
                style={{ width: `${confPct}%` }}
              />
            </span>
          </span>
          {r.urgency ? (
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold capitalize ${urgencyPresentation(r.urgency)}`}
            >
              {r.urgency} urgency
            </span>
          ) : null}
          {r.owner_team ? (
            <span className="inline-flex items-center gap-1 text-cx-fgMuted">
              <span className="text-2xs uppercase text-cx-fgDim">Owner</span>
              <span className="rounded-md border border-violet-400/25 bg-violet-500/[0.1] px-1.5 font-mono text-[10px] text-violet-100">
                {r.owner_team}
              </span>
            </span>
          ) : null}
          {r.estimated_impact_usd != null && r.estimated_impact_usd !== undefined ? (
            <span className="inline-flex items-center gap-1 text-cx-fgMuted">
              <span className="text-2xs uppercase text-cx-fgDim">Est. exposure</span>
              <span className="font-mono text-amber-100/90">
                ${Number(r.estimated_impact_usd).toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </span>
            </span>
          ) : null}
          {r.created_at ? (
            <span className="text-[10px] text-cx-fgDim">
              Queued <span className="font-mono text-cx-fgMuted">{formatIsoHuman(r.created_at)}</span>
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * One action type at a time + prev/next within type — keeps page height bounded.
 */
function RecommendationsQueuePanel({ interventionQueue }) {
  const items = interventionQueue?.items || [];

  const groups = useMemo(() => {
    const m = new Map();
    for (const r of items) {
      const k = r.rec_type || "unknown";
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(r);
    }
    for (const arr of m.values()) {
      arr.sort((a, b) => (Number(b.priority_score) || 0) - (Number(a.priority_score) || 0));
    }
    return m;
  }, [items]);

  const typeKeys = useMemo(() => Array.from(groups.keys()).sort(), [groups]);

  const [activeType, setActiveType] = useState(null);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (!typeKeys.length) return;
    if (!activeType || !groups.has(activeType)) {
      setActiveType(typeKeys[0]);
      setIdx(0);
    }
  }, [typeKeys, groups, activeType]);

  useEffect(() => {
    setIdx(0);
  }, [activeType]);

  if (!items.length) {
    return (
      <div className="rounded-2xl border border-dashed border-violet-500/25 bg-gradient-to-br from-violet-500/[0.06] to-transparent p-5 text-[13px] text-cx-fgMuted ring-1 ring-inset ring-white/[0.04]">
        <p className="font-medium text-cx-fg">No coding actions queued</p>
        <p className="mt-2 leading-relaxed">
          Recommendations appear when the engine creates <code className="text-cx-accent">coding_*</code> rows (seeded for
          the demo anchor provider, or after pipeline runs with actions enabled).
        </p>
      </div>
    );
  }

  const maxPriority = Math.max(...items.map((r) => Number(r.priority_score) || 0), 1);
  const list = activeType ? groups.get(activeType) || [] : [];
  const current = list[idx];
  const nInType = list.length;

  return (
    <div className="space-y-4">
      <p className="text-[11px] leading-snug text-cx-fgDim">
        Choose an <strong className="text-cx-fg">action type</strong> below. Use arrows to step through multiple
        recommendations of the same type.
      </p>

      <div className="-mx-1 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
        {typeKeys.map((k) => {
          const row = groups.get(k)?.[0];
          const meta = row ? recommendationMeta(row) : { actionLabel: k, accent: "sky", Icon: Sparkles };
          const n = groups.get(k)?.length || 0;
          const active = activeType === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setActiveType(k)}
              className={`flex min-w-[9.5rem] shrink-0 flex-col items-start gap-1 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                active
                  ? "border-cx-accent/50 bg-cx-accent/15 ring-1 ring-cx-accent/25"
                  : "border-cx-border/60 bg-white/[0.03] hover:border-cx-borderStrong hover:bg-white/[0.05]"
              }`}
            >
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-cx-fg">
                <meta.Icon className="h-3.5 w-3.5 shrink-0 opacity-90" strokeWidth={2} />
                {meta.actionLabel}
              </span>
              <span className="font-mono text-[9px] text-cx-fgDim">{k}</span>
              <span className="rounded-full bg-white/[0.08] px-2 py-0.5 font-mono text-[10px] text-cx-fgMuted">
                {n} queued
              </span>
            </button>
          );
        })}
      </div>

      {current ? (
        <>
          <RecommendationActionCard r={current} maxPriority={maxPriority} />
          {nInType > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2">
              <span className="text-[11px] text-cx-fgDim">
                <span className="font-mono text-cx-fg">{idx + 1}</span> / {nInType} in this type
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIdx((i) => Math.max(0, i - 1))}
                  disabled={idx <= 0}
                  className="inline-flex items-center gap-1 rounded-lg border border-cx-border bg-cx-deep/50 px-3 py-1.5 text-[12px] text-cx-fg transition-colors hover:border-cx-accent/40 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={2} />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setIdx((i) => Math.min(nInType - 1, i + 1))}
                  disabled={idx >= nInType - 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-cx-border bg-cx-deep/50 px-3 py-1.5 text-[12px] text-cx-fg transition-colors hover:border-cx-accent/40 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  Next
                  <ChevronRight className="h-4 w-4" strokeWidth={2} />
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <p className="text-[13px] text-cx-fgDim">Select an action type above.</p>
      )}
    </div>
  );
}

/** Map z-score to risk tone for borders and text */
function zScoreTone(z) {
  const a = Math.abs(Number(z) || 0);
  if (a >= 2) return "high";
  if (a >= 1) return "elevated";
  return "ok";
}

function MetricBar({ label, value, hint, tone }) {
  const v = Math.min(100, Math.max(0, Number(value) || 0));
  const barCls =
    tone === "high"
      ? "bg-gradient-to-r from-rose-600/90 to-amber-500/80"
      : tone === "elevated"
        ? "bg-gradient-to-r from-amber-600/80 to-amber-400/70"
        : "bg-gradient-to-r from-emerald-600/70 to-cyan-500/60";
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-medium text-cx-fg">{label}</span>
        <span className="font-mono text-[12px] tabular-nums text-cx-fg">{v.toFixed(1)}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-white/[0.06] ring-1 ring-white/[0.06]">
        <div className={`h-full rounded-full transition-all ${barCls}`} style={{ width: `${v}%` }} />
      </div>
      {hint ? <p className="text-[10px] leading-snug text-cx-fgDim">{hint}</p> : null}
    </div>
  );
}

/** Stacked horizontal bar for denial / pend / appeal / overturn counts */
function ClaimsStatusDistribution({ denial, pend, appeal, overturn }) {
  const d = Number(denial) || 0;
  const p = Number(pend) || 0;
  const a = Number(appeal) || 0;
  const o = Number(overturn) || 0;
  const total = d + p + a + o || 1;
  const segs = [
    { key: "denial", w: (d / total) * 100, label: "Denials", val: d, cls: "bg-rose-500/85" },
    { key: "pend", w: (p / total) * 100, label: "Pends", val: p, cls: "bg-amber-400/80" },
    { key: "appeal", w: (a / total) * 100, label: "Appeals", val: a, cls: "bg-violet-500/75" },
    { key: "overturn", w: (o / total) * 100, label: "Overturns", val: o, cls: "bg-emerald-500/70" },
  ];
  return (
    <div className="space-y-3">
      <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Claims status mix (volume)</p>
      <div className="flex h-4 overflow-hidden rounded-lg ring-1 ring-white/10">
        {segs.map(
          (s) =>
            s.val > 0 && (
              <div
                key={s.key}
                className={`${s.cls} flex items-center justify-center text-[10px] font-medium text-white/95 first:rounded-l-lg last:rounded-r-lg`}
                style={{ width: `${s.w}%` }}
                title={`${s.label}: ${s.val}`}
              >
                {s.w > 12 ? s.val : ""}
              </div>
            ),
        )}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-[11px]">
        {segs.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5 text-cx-fgMuted">
            <span className={`h-2 w-2 rounded-sm ${s.cls}`} />
            {s.label}: <strong className="font-mono text-cx-fg">{s.val}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Calendar-month intensity bars + optional operational event markers */
function MonthlyIntensityBarChart({ series, events }) {
  const rows = Array.isArray(series) ? series : [];
  if (!rows.length) return null;
  const vals = rows.map((r) => Number(r.intensity_proxy) || 0);
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const span = Math.max(maxV - minV, 1e-9);
  const eventMonths = new Set(
    (Array.isArray(events) ? events : [])
      .map((e) => (e.occurred_on || "").slice(0, 7))
      .filter(Boolean),
  );
  return (
    <div className="space-y-2">
      <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Intensity proxy by month (allowed ÷ units)</p>
      {/* Fixed-height track so bar % heights resolve; flex+items-end alone gives parents auto height and collapses %-height bars */}
      <div className="flex h-[13.5rem] gap-1 rounded-xl border border-cx-border/50 bg-gradient-to-b from-white/[0.05] via-white/[0.02] to-transparent px-1.5 pb-2 pt-4 shadow-inner shadow-black/20">
        {rows.map((row) => {
          const raw = Number(row.intensity_proxy) || 0;
          // Min–max within the window so one outlier month does not flatten every other bar.
          const h =
            vals.length <= 1 || span < 1e-12
              ? 85
              : 12 + ((raw - minV) / span) * 88;
          const isEv = eventMonths.has((row.month || "").slice(0, 7));
          const rank = vals.filter((v) => v >= Number(row.intensity_proxy)).length / vals.length;
          const barGrad =
            rank >= 0.75
              ? "from-rose-500/90 to-orange-400/75"
              : rank >= 0.5
                ? "from-amber-500/85 to-amber-400/65"
                : "from-emerald-600/75 to-cyan-500/55";
          const pct = Math.min(100, Math.max(h, 10));
          return (
            <div
              key={row.month}
              className="group flex min-h-0 min-w-[12px] max-w-[44px] flex-1 flex-col items-stretch"
            >
              <div className="relative flex min-h-0 flex-1 flex-col justify-end">
                {isEv && (
                  <span
                    className="pointer-events-none absolute bottom-0 left-1/2 z-10 w-px -translate-x-1/2 bg-sky-400/90 shadow-[0_0_10px_rgba(56,189,248,0.85)]"
                    style={{ top: 0 }}
                    title="Operational / system event in this month"
                  />
                )}
                <div
                  className={`w-full rounded-t-md bg-gradient-to-t ${barGrad} opacity-95 shadow-[0_-4px_12px_rgba(0,0,0,0.25)] transition group-hover:opacity-100`}
                  style={{ height: `${pct}%`, minHeight: "4px" }}
                  title={`${row.month}: ${row.intensity_proxy}`}
                />
              </div>
              <span className="mt-1.5 max-w-full shrink-0 truncate text-center font-mono text-[8px] leading-tight text-cx-fgDim sm:text-[9px]">
                {row.month.slice(2, 7)}
              </span>
            </div>
          );
        })}
      </div>
      <p className="text-[10px] leading-relaxed text-cx-fgDim">
        Bar height uses min–max scaling across the months shown (tooltips show raw allowed ÷ units). The{" "}
        <span className="text-sky-300">cyan line</span> marks months that overlap seeded operational events (fee updates,
        releases) for correlation review.
      </p>
    </div>
  );
}

/** Horizontal spectrum -3 … +3 with marker for z-score */
function ZScoreSpectrum({ z, label }) {
  const zc = Math.max(-3, Math.min(3, Number(z) || 0));
  const pct = ((zc + 3) / 6) * 100;
  const tone = zScoreTone(zc);
  const ring =
    tone === "high"
      ? "ring-rose-500/50 text-rose-200"
      : tone === "elevated"
        ? "ring-amber-400/45 text-amber-100"
        : "ring-emerald-500/40 text-emerald-100";
  return (
    <div className="space-y-2">
      {label ? (
        <p className="text-2xs uppercase tracking-wider text-cx-fgDim">{label}</p>
      ) : null}
      <div className="relative pt-2">
        <div className="h-3 w-full rounded-full bg-gradient-to-r from-emerald-600/50 via-slate-500/40 to-rose-600/60 ring-1 ring-white/10" />
        <div
          className={`absolute top-0 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full border-2 border-white/30 bg-cx-deep/90 text-[10px] font-bold shadow-lg ${ring}`}
          style={{ left: `${pct}%` }}
          title={`z = ${zc.toFixed(2)}`}
        >
          {zc.toFixed(1)}
        </div>
      </div>
      <div className="flex justify-between text-[9px] text-cx-fgDim">
        <span>−3 (low)</span>
        <span>0 peer avg</span>
        <span>+3 (high)</span>
      </div>
    </div>
  );
}

/** Provider intensity vs peer benchmark band (p50–p90) */
function PeerBenchmarkBullet({ peer }) {
  if (!peer) return null;
  const b = peer.benchmark_cell;
  const pv = Number(peer.provider_value);
  if (!b || b.p50 == null) {
    return (
      <p className="text-[11px] text-cx-fgDim">
        No benchmark cell for this segment yet — z-score and percentile still describe position among specialty peers.
      </p>
    );
  }
  const p50 = Number(b.p50);
  const p90 = Number(b.p90 ?? b.p95 ?? p50 * 1.5);
  const p95 = Number(b.p95 ?? p90 * 1.08);
  const scale = Math.max(pv, p95, p90, p50) * 1.05 || 1;
  const pct = (v) => Math.min(100, Math.max(0, (v / scale) * 100));
  return (
    <div className="space-y-2">
      <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Intensity vs benchmark band</p>
      <div className="relative min-h-[5.5rem] rounded-xl border border-cx-border/60 bg-white/[0.03] px-3 pb-6 pt-2">
        <div className="relative mx-auto mt-4 w-full max-w-[280px]">
          <div className="h-3 w-full rounded-full bg-gradient-to-r from-emerald-500/35 via-amber-500/30 to-rose-500/40 ring-1 ring-white/10" />
          <div
            className="absolute bottom-0 top-0 w-0.5 -translate-x-1/2 rounded-full bg-white/60"
            style={{ left: `${pct(p50)}%` }}
            title={`p50 ≈ ${p50.toFixed(0)}`}
          />
          <div
            className="absolute bottom-0 top-0 w-0.5 -translate-x-1/2 rounded-full bg-amber-400/90"
            style={{ left: `${pct(p90)}%` }}
            title={`p90 ≈ ${p90.toFixed(0)}`}
          />
          <div
            className="absolute -top-7 flex -translate-x-1/2 flex-col items-center"
            style={{ left: `${pct(pv)}%` }}
          >
            <span className="whitespace-nowrap rounded-md border border-cx-accent/40 bg-cx-accent/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-cx-accent shadow-sm">
              You {pv.toFixed(0)}
            </span>
            <span className="mt-1 h-2.5 w-2.5 rounded-full border-2 border-cx-accent bg-cx-deep shadow-[0_0_10px_rgba(56,189,248,0.45)]" />
          </div>
        </div>
        <div className="mx-auto mt-2 flex max-w-[280px] justify-between font-mono text-[9px] text-cx-fgDim">
          <span>0</span>
          <span className="text-emerald-300/90">p50</span>
          <span className="text-amber-300/90">p90</span>
          <span>{scale.toFixed(0)}</span>
        </div>
      </div>
      <p className="text-[10px] leading-relaxed text-cx-fgDim">
        The gradient band is the peer spread; ticks are stored benchmark percentiles. Your marker uses the same intensity
        proxy as the trend window (allowed per unit).
      </p>
    </div>
  );
}

/** Common CARC / remark hints for policy-gap scenario keys (first segment of signature). */
const CARC_HINTS = {
  CO50:
    "Payment adjusted — payer does not support medical necessity or contract benefit for this code combo (often documentation or policy alignment).",
  CO97:
    "Payment adjusted for bundling / mutually exclusive procedure (included code or same-day overlap).",
  CO45:
    "Charge exceeds fee schedule / contracted or maximum allowable.",
  CO16:
    "Claim/service lacks information needed for adjudication.",
  B15:
    "Bundled service — payment included in another procedure allowance.",
  PR96:
    "Non-covered charge — plan exclusion or benefit limitation.",
};

const CLAIM_TYPE_LABELS = {
  PROF: "Professional",
  INST: "Institutional",
  DENT: "Dental",
  PHAR: "Pharmacy",
  na: "Not specified",
};

function parsePolicySignature(signature) {
  if (!signature || typeof signature !== "string") {
    return { parts: [], reasonCode: null, claimTypeKey: null, extra: null };
  }
  const parts = signature.split("|").map((p) => p.trim());
  return {
    parts,
    reasonCode: parts[0] || null,
    claimTypeKey: parts[1] || null,
    extra: parts[2] ?? null,
  };
}

function PolicyGapScoreRing({ score }) {
  const uid = useId();
  const gid = `${uid.replace(/:/g, "")}-pg`;
  const s = Math.min(100, Math.max(0, Number(score) || 0));
  const r = 38;
  const stroke = 9;
  const c = 2 * Math.PI * r;
  const dash = (s / 100) * c;
  const tone = s >= 70 ? "high" : s >= 45 ? "mid" : "low";
  const strokeColor =
    tone === "high" ? "#f43f5e" : tone === "mid" ? "#f59e0b" : "#34d399";

  return (
    <div className="relative mx-auto h-[108px] w-[108px] shrink-0">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
        <defs>
          <linearGradient id={gid} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={tone === "high" ? "#fb7185" : tone === "mid" ? "#fcd34d" : "#6ee7b7"} />
            <stop offset="100%" stopColor={strokeColor} />
          </linearGradient>
        </defs>
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.07)"
          strokeWidth={stroke}
        />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={`url(#${gid})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
        <span className="font-mono text-2xl font-bold leading-none tabular-nums text-cx-fg">{s.toFixed(0)}</span>
        <span className="mt-0.5 text-[9px] font-medium uppercase tracking-wider text-cx-fgDim">gap score</span>
      </div>
    </div>
  );
}

function PolicyGapCard({ g, maxOcc, maxClaims }) {
  const { reasonCode, claimTypeKey, extra, parts } = parsePolicySignature(g.scenario_signature);
  const hint = (reasonCode && CARC_HINTS[reasonCode]) || null;
  const claimLbl =
    (claimTypeKey && CLAIM_TYPE_LABELS[claimTypeKey]) || claimTypeKey || "—";
  const score = Number(g.policy_gap_score) || 0;
  const occ = Number(g.occurrence_count) || 0;
  const aff = Number(g.affected_claim_count) || 0;
  const occPct = maxOcc > 0 ? Math.min(100, (occ / maxOcc) * 100) : 0;
  const affPct = maxClaims > 0 ? Math.min(100, (aff / maxClaims) * 100) : 0;
  const status = (g.status || "open").toLowerCase();
  const statusCls =
    status === "open"
      ? "border-amber-400/40 bg-amber-500/15 text-amber-100"
      : status === "closed"
        ? "border-white/15 bg-white/[0.06] text-cx-fgMuted"
        : "border-cx-border bg-white/[0.04] text-cx-fgMuted";

  return (
    <li className="list-none">
      <div className="overflow-hidden rounded-2xl border border-cx-border/70 bg-gradient-to-br from-violet-500/[0.08] via-white/[0.02] to-cyan-500/[0.06] shadow-[0_0_0_1px_rgba(255,255,255,0.04)]">
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-stretch">
          <div className="flex shrink-0 flex-col items-center justify-center sm:w-[120px]">
            <PolicyGapScoreRing score={score} />
            <span
              className={`mt-2 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusCls}`}
            >
              {g.status || "open"}
            </span>
          </div>

          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {parts.map((p, i) => (
                <span
                  key={`${g.id}-${i}`}
                  className="rounded-lg border border-white/15 bg-black/25 px-2 py-1 font-mono text-[11px] text-cyan-200/95"
                  title={i === 0 ? hint || "Scenario token" : "Signature segment"}
                >
                  {p || "—"}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              {reasonCode ? (
                <span className="rounded-md bg-rose-500/20 px-2 py-0.5 font-medium text-rose-100/95">
                  Reason: {reasonCode}
                </span>
              ) : null}
              <span className="rounded-md bg-sky-500/20 px-2 py-0.5 text-sky-100/90">Type: {claimLbl}</span>
              {extra && extra !== "na" ? (
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-cx-fgMuted">Ctx: {extra}</span>
              ) : null}
            </div>
            {hint ? (
              <p className="border-l-2 border-cx-accent/50 pl-3 text-[12px] leading-relaxed text-cx-fgMuted">{hint}</p>
            ) : (
              <p className="text-[11px] italic text-cx-fgDim">
                Scenario key <span className="font-mono text-cx-fgMuted">{g.scenario_signature}</span> — map denial /
                remark codes to payer policy for root cause.
              </p>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex justify-between text-[10px] uppercase tracking-wider text-cx-fgDim">
                  <span>Occurrences</span>
                  <span className="font-mono text-cx-fg">{occ}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/[0.07] ring-1 ring-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500/80 to-fuchsia-500/70"
                    style={{ width: `${occPct}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-[10px] uppercase tracking-wider text-cx-fgDim">
                  <span>Affected claims</span>
                  <span className="font-mono text-cx-fg">{aff}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/[0.07] ring-1 ring-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-500/75 to-emerald-500/65"
                    style={{ width: `${affPct}%` }}
                  />
                </div>
              </div>
            </div>

            {g.recommendation ? (
              <div className="rounded-xl border border-white/10 bg-black/20 px-3 py-2">
                <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Suggested action</p>
                <p className="mt-1 text-[12px] leading-snug text-cx-fg">{g.recommendation}</p>
              </div>
            ) : null}
            {g.business_rationale ? (
              <p className="text-[11px] leading-relaxed text-cx-fgDim">
                <span className="font-medium text-cx-fgMuted">Why it matters: </span>
                {g.business_rationale}
              </p>
            ) : null}
            {g.evidence && Object.keys(g.evidence).length > 0 ? (
              <details className="text-[11px] text-cx-fgDim">
                <summary className="cursor-pointer text-cx-accent">Evidence payload</summary>
                <pre className="mt-2 overflow-x-auto rounded-lg bg-black/40 p-2 font-mono text-[10px]">
                  {JSON.stringify(g.evidence, null, 2)}
                </pre>
              </details>
            ) : null}
            {g.updated_at ? (
              <p className="text-[10px] text-cx-fgDim">Updated {g.updated_at}</p>
            ) : null}
          </div>
        </div>
      </div>
    </li>
  );
}

function PolicyGapsVisual({ items }) {
  const list = Array.isArray(items) ? items.slice(0, 8) : [];
  if (!list.length) return null;
  const maxOcc = Math.max(...list.map((x) => Number(x.occurrence_count) || 0), 1);
  const maxClaims = Math.max(...list.map((x) => Number(x.affected_claim_count) || 0), 1);
  const maxScore = Math.max(...list.map((x) => Number(x.policy_gap_score) || 0), 1);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-gradient-to-r from-violet-500/[0.12] via-transparent to-amber-500/[0.08] p-4">
        <p className="text-2xs font-medium uppercase tracking-wider text-cx-fgDim">How to read policy gap signals</p>
        <ul className="mt-2 list-inside list-disc space-y-1.5 text-[11px] leading-relaxed text-cx-fgMuted">
          <li>
            <strong className="text-cx-fg">Scenario signature</strong> (pipe-separated) encodes denial/remark pattern +
            claim context — same scenario repeating suggests an edit or policy clarity gap.
          </li>
          <li>
            <strong className="text-cx-fg">Gap score</strong> (0–100 ring) ranks severity; volume bars compare
            occurrences and affected claims within this list (not a national benchmark).
          </li>
          <li>
            <strong className="text-cx-fg">Suggested action</strong> is the operational fix (prepay edit, policy
            update, education) tied to the finding.
          </li>
        </ul>
        <div className="mt-3 flex flex-wrap gap-3 border-t border-white/10 pt-3 text-[11px]">
          <span className="text-cx-fgDim">
            Listed: <strong className="text-cx-fg">{list.length}</strong>
          </span>
          <span className="text-cx-fgDim">
            Highest score in view:{" "}
            <strong className="font-mono text-amber-200">{maxScore.toFixed(1)}</strong>
          </span>
        </div>
      </div>
      <ul className="space-y-4">
        {list.map((g) => (
          <PolicyGapCard key={g.id} g={g} maxOcc={maxOcc} maxClaims={maxClaims} />
        ))}
      </ul>
    </div>
  );
}

const RULE_BUCKET_LABELS = {
  modifier_anomalies: "Modifiers & bundling",
  units_anomalies: "Units / quantity",
  dx_proc: "Diagnosis ↔ procedure",
  pos_shift: "Place of service",
  code_inflation: "Code level / E&M intensity",
  drg_institutional: "DRG (institutional)",
  reimbursement_without_utilization_lift: "Reimbursement vs utilization",
  documentation_mismatch_pattern: "Documentation alignment",
};

function humanizeHypothesis(h) {
  return String(h)
    .replace(/_/g, " ")
    .replace(/\bdx\b/i, "DX")
    .replace(/\bem\b/i, "E/M")
    .replace(/\brcm\b/i, "RCM")
    .replace(/\behr\b/i, "EHR")
    .replace(/\bsiu\b/i, "SIU");
}

function investigationStatusBadgeClass(status) {
  const s = (status || "").toLowerCase();
  if (s.includes("progress") || s === "open")
    return "border-sky-400/45 bg-sky-500/[0.14] text-sky-100";
  if (s.includes("closed") || s.includes("resolved") || s === "done")
    return "border-emerald-400/45 bg-emerald-500/[0.14] text-emerald-100";
  if (s.includes("pending") || s.includes("queue"))
    return "border-amber-400/45 bg-amber-500/[0.14] text-amber-100";
  return "border-white/12 bg-white/[0.06] text-cx-fgMuted";
}

function hitlDecisionBadgeClass(decision) {
  const d = (decision || "").toLowerCase();
  if (d.includes("approv")) return "border-emerald-400/45 bg-emerald-500/[0.14] text-emerald-100";
  if (d.includes("reject") || d.includes("deny")) return "border-rose-400/45 bg-rose-500/[0.14] text-rose-100";
  return "border-violet-400/40 bg-violet-500/[0.12] text-violet-100";
}

function InvestigationWorkflowPanel({
  invTitle,
  setInvTitle,
  selectedClaimId,
  analysisId,
  invBusy,
  invMsg,
  openInvestigation,
  investigations,
}) {
  return (
    <>
      <div className="mb-6 overflow-hidden rounded-2xl border border-violet-500/25 bg-gradient-to-br from-violet-500/[0.08] via-transparent to-cyan-500/[0.05] p-4 ring-1 ring-inset ring-white/[0.05]">
        <div className="mb-3 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-black/20 text-violet-200">
            <Gavel className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <div>
            <p className="text-2xs font-semibold uppercase tracking-[0.18em] text-cx-fgDim">Open a case</p>
            <p className="text-[12px] leading-snug text-cx-fgMuted">
              Use <strong className="text-cx-fg">Focus</strong> on a workbench row so claim and analysis IDs populate.
              Outcomes (TP/FP) can be updated via API.
            </p>
          </div>
        </div>
        <label className="mb-1 block text-2xs uppercase tracking-wider text-cx-fgDim">Case title</label>
        <input
          type="text"
          value={invTitle}
          onChange={(e) => setInvTitle(e.target.value)}
          className="mb-3 w-full max-w-lg rounded-xl border border-cx-border/80 bg-cx-deep/70 px-3 py-2 text-[13px] text-cx-fg shadow-inner shadow-black/20 focus:border-cx-accent/40 focus:outline-none focus:ring-1 focus:ring-cx-accent/25"
        />
        <div className="mb-3 flex flex-wrap gap-3 rounded-xl border border-white/[0.06] bg-black/20 px-3 py-2 text-[12px] text-cx-fgMuted">
          <span>
            Claim{" "}
            <span className="font-mono text-[11px] text-cyan-200/90" title={selectedClaimId || undefined}>
              {selectedClaimId ? `${selectedClaimId.slice(0, 14)}…` : "—"}
            </span>
          </span>
          <span className="text-cx-fgDim">|</span>
          <span>
            Analysis{" "}
            <span className="font-mono text-[11px] text-violet-200/90" title={analysisId || undefined}>
              {analysisId ? `${analysisId.slice(0, 14)}…` : "—"}
            </span>
          </span>
        </div>
        <button
          type="button"
          disabled={invBusy || !selectedClaimId || !analysisId}
          onClick={openInvestigation}
          className="inline-flex items-center gap-2 rounded-xl border border-cx-accent/45 bg-cx-accent/15 px-4 py-2.5 text-[13px] font-medium text-cx-accent shadow-[0_0_20px_rgba(94,200,242,0.12)] transition-colors hover:border-cx-accent hover:bg-cx-accent/20 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Gavel className="h-4 w-4" strokeWidth={1.75} />
          {invBusy ? "Opening…" : "Open investigation"}
        </button>
        {invMsg ? (
          <p className="mt-3 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-[12px] text-cx-fgMuted">{invMsg}</p>
        ) : null}
      </div>

      {investigations?.items?.length ? (
        <div className="overflow-hidden rounded-2xl border border-cx-border/50 bg-gradient-to-br from-white/[0.03] to-transparent shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <div className="border-b border-white/[0.06] bg-gradient-to-r from-violet-500/[0.12] to-cyan-500/[0.08] px-4 py-2.5">
            <p className="text-2xs font-semibold uppercase tracking-[0.18em] text-cx-fgDim">Active & recent cases</p>
            <p className="text-[11px] text-cx-fgMuted">Newest investigations for this provider</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-[12px]">
              <thead>
                <tr className="text-2xs uppercase tracking-[0.12em] text-violet-100/75">
                  <th className="px-3 py-2.5 pl-4 font-semibold">Title</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 pr-4 font-semibold">Opened</th>
                </tr>
              </thead>
              <tbody>
                {investigations.items.map((x, i) => (
                  <tr
                    key={x.id}
                    className={`border-b border-white/[0.04] transition-colors hover:bg-white/[0.04] ${i % 2 === 0 ? "bg-white/[0.02]" : "bg-violet-500/[0.03]"}`}
                  >
                    <td className="max-w-[14rem] px-3 py-2.5 pl-4 align-middle font-medium leading-snug text-cx-fg">
                      {x.title}
                    </td>
                    <td className="px-3 py-2.5 align-middle">
                      <span
                        className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-semibold capitalize ${investigationStatusBadgeClass(x.status)}`}
                      >
                        {x.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 pr-4 align-middle font-mono text-[11px] text-sky-100/85">
                      {formatIsoHuman(x.opened_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-cx-border/70 bg-white/[0.02] px-4 py-4 text-[13px] text-cx-fgDim">
          No investigations yet for this provider.
        </div>
      )}
    </>
  );
}

function HITLHistoryPanel({ reviews }) {
  if (!reviews?.items?.length) {
    return (
      <div className="rounded-xl border border-dashed border-emerald-500/25 bg-emerald-500/[0.04] px-4 py-4 text-[13px] text-cx-fgMuted">
        No HITL reviews in the database yet (seed may add one after a recommendation is reviewed).
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl border border-emerald-500/20 bg-gradient-to-r from-emerald-500/[0.1] to-cyan-500/[0.06] px-4 py-3">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-emerald-200/90" strokeWidth={1.75} />
          <p className="text-[11px] leading-snug text-cx-fgMuted">
            Human decisions on coding recommendations — use for governance and model feedback loops.
          </p>
        </div>
      </div>
      <ul className="space-y-2">
        {reviews.items.slice(0, 12).map((r, i) => (
          <li
            key={`${r.recommendation_id}-${r.decided_at}-${i}`}
            className="flex flex-col gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${hitlDecisionBadgeClass(r.decision)}`}
              >
                {r.decision}
              </span>
              <span className="font-mono text-[10px] text-cx-fgDim" title={r.recommendation_id}>
                rec {r.recommendation_id?.slice(0, 8)}…
              </span>
            </div>
            <div className="flex flex-col items-start gap-1 sm:items-end">
              <span className="font-mono text-[11px] text-sky-100/90">{formatIsoHuman(r.decided_at)}</span>
              {r.override_reason ? (
                <span className="max-w-md text-[11px] leading-snug text-cx-fgDim">
                  Note: <span className="text-cx-fgMuted">{r.override_reason}</span>
                </span>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FinancialImpactPanel({ financial, exposureNote }) {
  if (!financial) {
    return <p className="text-[13px] text-cx-fgDim">—</p>;
  }
  const scores = financial.scores || {};
  const z = financial.peer_z_score;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/[0.12] to-orange-500/[0.06] p-4 ring-1 ring-inset ring-white/[0.05]">
          <p className="text-2xs font-semibold uppercase tracking-wider text-amber-100/80">Est. financial exposure</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-50">
            ${Number(financial.estimated_financial_exposure_usd).toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </p>
          <p className="mt-2 text-[10px] leading-snug text-amber-100/70">Modeled from peer z vs allowed (90d window)</p>
        </div>
        <div className="rounded-2xl border border-cyan-500/25 bg-gradient-to-br from-cyan-500/[0.1] to-transparent p-4">
          <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Peer z-score</p>
          <p
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              Math.abs(Number(z) || 0) >= 2 ? "text-rose-300" : "text-cyan-100"
            }`}
          >
            {z != null ? Number(z).toFixed(2) : "—"}
          </p>
          <p className="mt-2 text-[10px] text-cx-fgDim">Specialty cohort intensity distribution</p>
        </div>
        <div className="rounded-2xl border border-rose-500/25 bg-gradient-to-br from-rose-500/[0.08] to-transparent p-4 sm:col-span-2 lg:col-span-1">
          <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Denial dollars (approx)</p>
          <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-rose-100/95">
            ${Number(financial.denial_exposure_approx || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </p>
        </div>
      </div>
      <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
        <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Allowed (current window)</p>
        <p className="mt-1 font-mono text-lg text-cx-fg">{financial.total_allowed_current}</p>
      </div>
      {exposureNote ? (
        <p className="rounded-lg border border-amber-500/20 bg-amber-500/[0.06] px-3 py-2 text-[12px] leading-relaxed text-cx-fgMuted">
          {exposureNote}
        </p>
      ) : null}
      {Object.keys(scores).length > 0 ? (
        <div>
          <p className="mb-2 text-2xs font-semibold uppercase tracking-[0.18em] text-cx-fgDim">Related scores</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(scores).map(([k, v]) => (
              <div
                key={k}
                className="rounded-lg border border-white/10 bg-black/20 px-2.5 py-2 text-center"
              >
                <p className="text-[9px] uppercase tracking-wider text-cx-fgDim">{k.replace(/_/g, " ")}</p>
                <p className="mt-1 font-mono text-sm font-semibold text-cx-fg">
                  {typeof v === "number" && Number.isFinite(v) ? v.toFixed(1) : String(v)}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function OutcomeTrackerPanel({ interventionId, setInterventionId, outcomeErr, outcomes }) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-fuchsia-500/20 bg-gradient-to-r from-fuchsia-500/[0.08] to-violet-500/[0.06] px-4 py-3">
        <div className="flex items-start gap-2">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-fuchsia-200/90" strokeWidth={1.75} />
          <p className="text-[12px] leading-relaxed text-cx-fgMuted">
            Load outcome snapshots after an intervention runs. Paste the <strong className="text-cx-fg">intervention UUID</strong>{" "}
            from operations — metrics appear when snapshots exist.
          </p>
        </div>
      </div>
      <label className="block text-2xs uppercase tracking-wider text-cx-fgDim">Intervention UUID</label>
      <input
        type="text"
        value={interventionId}
        onChange={(e) => setInterventionId(e.target.value)}
        placeholder="e.g. from recommendations / interventions system"
        className="w-full max-w-xl rounded-xl border border-cx-border/80 bg-cx-deep/70 px-3 py-2.5 font-mono text-[12px] text-cx-fg placeholder:text-cx-fgDim focus:border-fuchsia-400/40 focus:outline-none focus:ring-1 focus:ring-fuchsia-400/25"
      />
      {outcomeErr ? (
        <p className="flex items-start gap-2 rounded-lg border border-cx-danger/30 bg-cx-danger/10 px-3 py-2 text-[12px] text-cx-danger">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {outcomeErr}
        </p>
      ) : null}
      {outcomes?.snapshots?.length ? (
        <div>
          <p className="mb-3 text-2xs font-semibold uppercase tracking-[0.18em] text-cx-fgDim">Snapshot timeline</p>
          <ul className="space-y-3">
            {outcomes.snapshots.map((s, i) => (
              <li
                key={`${s.measured_at}-${i}`}
                className="relative rounded-xl border border-white/[0.08] bg-gradient-to-br from-white/[0.05] to-transparent pl-4 pr-3 py-3 before:absolute before:left-0 before:top-0 before:h-full before:w-1 before:rounded-l-xl before:bg-gradient-to-b before:from-fuchsia-500/80 before:to-violet-500/60"
              >
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-cx-fgDim">
                  <Clock className="h-3.5 w-3.5 text-fuchsia-300/90" />
                  <span className="font-mono text-sky-100/90">{formatIsoHuman(s.measured_at)}</span>
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {s.denial_rate != null ? (
                    <div className="rounded-lg border border-white/10 bg-black/25 px-2 py-1.5">
                      <p className="text-[9px] uppercase text-cx-fgDim">Denial rate</p>
                      <p className="font-mono text-sm text-cx-fg">
                        {(() => {
                          const dr = Number(s.denial_rate);
                          const pct = dr <= 1 && dr >= 0 ? dr * 100 : dr;
                          return `${pct.toFixed(2)}%`;
                        })()}
                      </p>
                    </div>
                  ) : null}
                  {s.coding_intensity_proxy != null ? (
                    <div className="rounded-lg border border-white/10 bg-black/25 px-2 py-1.5">
                      <p className="text-[9px] uppercase text-cx-fgDim">Intensity proxy</p>
                      <p className="font-mono text-sm text-cyan-100/90">{Number(s.coding_intensity_proxy).toFixed(2)}</p>
                    </div>
                  ) : null}
                  {s.reimbursement_total != null ? (
                    <div className="rounded-lg border border-white/10 bg-black/25 px-2 py-1.5">
                      <p className="text-[9px] uppercase text-cx-fgDim">Reimbursement</p>
                      <p className="font-mono text-sm text-amber-100/90">{s.reimbursement_total}</p>
                    </div>
                  ) : null}
                </div>
                {s.metrics && typeof s.metrics === "object" && Object.keys(s.metrics).length > 0 ? (
                  <details className="mt-2 text-[11px] text-cx-fgDim">
                    <summary className="cursor-pointer text-cx-accent">Extra metrics</summary>
                    <pre className="mt-2 max-h-32 overflow-auto rounded-lg border border-white/10 bg-black/30 p-2 font-mono text-[10px]">
                      {JSON.stringify(s.metrics, null, 2)}
                    </pre>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : outcomes && !outcomes.snapshots?.length ? (
        <p className="text-[13px] text-cx-fgDim">No snapshots for this intervention id yet.</p>
      ) : null}
      {outcomes && (
        <details className="text-[11px] text-cx-fgDim">
          <summary className="cursor-pointer text-cx-accent">Raw outcome payload (auditors)</summary>
          <div className="mt-2">
            <JsonBlock data={outcomes} />
          </div>
        </details>
      )}
    </div>
  );
}

function ExplanationTracePanel({ analysisId, setAnalysisId, explanationErr, explanation }) {
  return (
    <div className="space-y-4">
      {!analysisId?.trim() && (
        <div className="rounded-xl border border-sky-500/25 bg-sky-500/[0.06] px-4 py-3 text-[12px] leading-relaxed text-cx-fgMuted">
          Use <strong className="text-cx-fg">Focus</strong> on a workbench row to load scores and rule hits, or paste an
          analysis UUID below.
        </div>
      )}
      <div>
        <label className="mb-1 block text-2xs uppercase tracking-wider text-cx-fgDim">Analysis UUID</label>
        <input
          type="text"
          value={analysisId}
          onChange={(e) => setAnalysisId(e.target.value)}
          placeholder="Focused from workbench"
          className="w-full max-w-xl rounded-xl border border-cx-border/80 bg-cx-deep/70 px-3 py-2.5 font-mono text-[12px] text-cx-fg placeholder:text-cx-fgDim focus:border-sky-400/40 focus:outline-none focus:ring-1 focus:ring-sky-400/25"
        />
      </div>
      {explanationErr && (
        <p className="flex items-start gap-2 rounded-lg border border-cx-danger/30 bg-cx-danger/10 px-3 py-2 text-[12px] text-cx-danger">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {explanationErr}
        </p>
      )}
      {explanation && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/[0.08] px-3 py-2.5">
              <p className="text-2xs uppercase text-cx-fgDim">Analysis</p>
              <p className="mt-1 font-mono text-[11px] text-cyan-100/95 break-all">{explanation.analysis_id}</p>
            </div>
            <div className="rounded-xl border border-violet-500/25 bg-violet-500/[0.08] px-3 py-2.5">
              <p className="text-2xs uppercase text-cx-fgDim">Claim</p>
              <p className="mt-1 font-mono text-[11px] text-violet-100/95 break-all">{explanation.claim_id}</p>
            </div>
          </div>

          {Array.isArray(explanation.evidence_artifact_ids) && explanation.evidence_artifact_ids.length > 0 ? (
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-3">
              <p className="text-2xs font-semibold uppercase tracking-wider text-cx-fgDim">Evidence artifacts</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {explanation.evidence_artifact_ids.map((id) => (
                  <li
                    key={id}
                    className="rounded-md border border-white/10 bg-black/25 px-2 py-0.5 font-mono text-[10px] text-cx-fgMuted"
                  >
                    {id}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {explanation.statistical_scores && typeof explanation.statistical_scores === "object" ? (
            <div className="overflow-hidden rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/[0.08] to-transparent">
              <div className="border-b border-white/[0.06] bg-gradient-to-r from-emerald-500/[0.15] to-transparent px-4 py-2">
                <p className="text-2xs font-semibold uppercase tracking-[0.18em] text-emerald-100/80">Statistical scores</p>
              </div>
              <div className="grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-3">
                {Object.entries(explanation.statistical_scores)
                  .filter(([k]) => k !== "root_cause_hypotheses")
                  .map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-white/10 bg-black/20 px-2.5 py-2">
                      <p className="text-[9px] uppercase tracking-wider text-cx-fgDim">{k.replace(/_/g, " ")}</p>
                      <div className="mt-1 font-mono text-sm text-emerald-100/95">
                        {typeof v === "object" && v !== null ? (
                          <pre className="max-h-24 overflow-auto whitespace-pre-wrap break-words text-[10px] leading-relaxed text-emerald-100/85">
                            {JSON.stringify(v, null, 2)}
                          </pre>
                        ) : (
                          String(v)
                        )}
                      </div>
                    </div>
                  ))}
              </div>
              {Array.isArray(explanation.statistical_scores?.root_cause_hypotheses) &&
                explanation.statistical_scores.root_cause_hypotheses.length > 0 && (
                  <div className="border-t border-white/[0.06] px-4 py-3">
                    <p className="text-2xs uppercase text-cx-fgDim">Root-cause hypotheses (deterministic)</p>
                    <ul className="mt-2 space-y-1.5">
                      {explanation.statistical_scores.root_cause_hypotheses.map((h) => (
                        <li
                          key={h}
                          className="flex gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-2 text-[12px] leading-snug text-cx-fgMuted"
                        >
                          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300/90" />
                          {humanizeHypothesis(h)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
            </div>
          ) : null}

          {explanation.rule_hits && typeof explanation.rule_hits === "object" ? (
            <div className="overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/[0.08] to-transparent">
              <div className="border-b border-white/[0.06] bg-gradient-to-r from-amber-500/[0.18] to-orange-500/[0.08] px-4 py-2.5">
                <p className="text-2xs font-semibold uppercase tracking-[0.18em] text-amber-100/90">Rule engine buckets</p>
                <p className="text-[11px] text-amber-100/70">Which coding rules fired for this analysis</p>
              </div>
              <div className="space-y-2 p-3">
                {Object.entries(explanation.rule_hits).map(([key, val]) => {
                  const label = RULE_BUCKET_LABELS[key] || key.replace(/_/g, " ");
                  const active =
                    (Array.isArray(val) && val.length > 0) ||
                    (val && typeof val === "object" && !Array.isArray(val) && Object.keys(val).length > 0) ||
                    val === true ||
                    (typeof val === "number" && val > 0);
                  return (
                    <div
                      key={key}
                      className={`rounded-xl border px-3 py-2.5 ${
                        active
                          ? "border-amber-400/35 bg-amber-500/[0.1]"
                          : "border-white/[0.06] bg-white/[0.02]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[13px] font-medium text-cx-fg">{label}</span>
                        <span className="font-mono text-[10px] text-cx-fgDim">{key}</span>
                      </div>
                      {val != null && typeof val !== "boolean" ? (
                        <pre className="mt-2 max-h-28 overflow-auto rounded-lg border border-black/30 bg-black/35 p-2 font-mono text-[10px] leading-relaxed text-cx-fgMuted">
                          {typeof val === "string" ? val : JSON.stringify(val, null, 2)}
                        </pre>
                      ) : (
                        <p className="mt-1 text-[11px] text-cx-fgDim">{String(val)}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {Array.isArray(explanation.line_evaluations) && explanation.line_evaluations.length > 0 ? (
            <div>
              <p className="mb-2 text-2xs font-semibold uppercase tracking-[0.18em] text-cx-fgDim">Line-level evaluations</p>
              <div className="max-h-48 space-y-2 overflow-y-auto rounded-xl border border-white/10 bg-black/25 p-2">
                {explanation.line_evaluations.map((line, idx) => (
                  <div key={idx} className="rounded-lg border border-white/[0.06] bg-white/[0.04] px-2.5 py-2 text-[11px]">
                    <div className="flex flex-wrap justify-between gap-2 font-mono">
                      <span className="text-cx-fg">Line {line.line_number}</span>
                      <span className="text-cyan-200/90">{line.procedure_code}</span>
                      <span className="text-cx-fgDim">score {line.line_score ?? "—"}</span>
                    </div>
                    {Array.isArray(line.flags) && line.flags.length > 0 ? (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {line.flags.map((f) => (
                          <span
                            key={f}
                            className="rounded bg-rose-500/25 px-1.5 py-0.5 font-mono text-[10px] text-rose-100/90"
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <details className="rounded-xl border border-white/[0.08] bg-black/30 text-[11px] text-cx-fgDim">
            <summary className="cursor-pointer px-3 py-2.5 font-medium text-cx-accent">Full JSON (auditors & integrations)</summary>
            <div className="border-t border-white/[0.06] p-2">
              <JsonBlock data={explanation} />
            </div>
          </details>
        </div>
      )}
    </div>
  );
}

/** Rich claim coding / upcoding inspector (driven by GET .../claims/{id}/anomaly) */
function ClaimInspectorPanel({
  claimNumber,
  serviceFrom,
  detail,
  loading,
  err,
  onUseForRun,
  pipelineBusy,
}) {
  const noAnalysis = err && /no analysis/i.test(err);
  const scores = detail?.statistical_scores || {};
  const sev = scores.severity_score;
  const sus = detail?.claim_suspicion_score;
  const rh = detail?.rule_hits || {};
  const hypotheses = Array.isArray(scores.root_cause_hypotheses) ? scores.root_cause_hypotheses : [];

  return (
    <aside className="relative overflow-hidden rounded-2xl border border-cyan-500/25 bg-gradient-to-b from-cyan-500/[0.09] via-cx-deep/90 to-cx-deep p-4 shadow-[0_0_40px_-12px_rgba(34,211,238,0.35)] lg:sticky lg:top-24">
      <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-violet-500/15 blur-3xl" />
      <div className="relative">
        <div className="flex items-start gap-2">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-200">
            <ScanLine className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <div>
            <p className="text-2xs font-medium uppercase tracking-[0.2em] text-cx-fgDim">Claim coding signals</p>
            <h3 className="font-display text-base font-semibold tracking-tight text-cx-fg">Upcoding &amp; risk review</h3>
          </div>
        </div>

        {!claimNumber && (
          <p className="mt-4 text-[12px] leading-relaxed text-cx-fgMuted">
            Load claims for the selected provider, then <strong className="text-cx-fg">select a claim</strong> in the list
            to see suspicion scores, rule hits, and likely drivers side-by-side with the pipeline.
          </p>
        )}

        {claimNumber && (
          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-2">
              <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Claim</p>
              <p className="font-mono text-sm font-medium text-cx-fg">{claimNumber}</p>
              {serviceFrom ? (
                <p className="mt-1 text-[11px] text-cx-fgDim">Service from {serviceFrom}</p>
              ) : null}
            </div>

            {loading && (
              <p className="text-[12px] text-cx-fgMuted">Loading analysis…</p>
            )}

            {err && !loading && (
              <div
                className={`rounded-xl border px-3 py-3 text-[12px] leading-relaxed ${
                  noAnalysis
                    ? "border-amber-500/35 bg-amber-500/10 text-amber-100/95"
                    : "border-cx-danger/35 bg-cx-danger/10 text-rose-100"
                }`}
              >
                {noAnalysis ? (
                  <>
                    <p className="font-medium text-amber-50">No saved analysis for this claim yet</p>
                    <p className="mt-1 text-amber-100/90">
                      Run the on-demand pipeline once to materialize anomaly scores and rule hits for this UUID.
                    </p>
                    <button
                      type="button"
                      disabled={pipelineBusy}
                      onClick={onUseForRun}
                      className="mt-3 inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-[12px] font-medium text-amber-50 transition hover:bg-amber-500/25 disabled:opacity-50"
                    >
                      <FlaskConical className="h-4 w-4" />
                      Run analysis for this claim
                    </button>
                  </>
                ) : (
                  err
                )}
              </div>
            )}

            {detail && !loading && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-rose-500/25 bg-rose-500/[0.08] px-3 py-2 text-center">
                    <p className="text-2xs uppercase text-cx-fgDim">Suspicion</p>
                    <p className="font-mono text-xl font-bold tabular-nums text-rose-200">
                      {sus != null ? Number(sus).toFixed(1) : "—"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-violet-500/25 bg-violet-500/[0.08] px-3 py-2 text-center">
                    <p className="text-2xs uppercase text-cx-fgDim">Severity</p>
                    <p className="font-mono text-xl font-bold tabular-nums text-violet-200">
                      {sev != null ? Number(sev).toFixed(1) : "—"}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-2xs uppercase tracking-wider text-cx-fgDim">Upcoding / risk drivers</p>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(rh).map(([key, hits]) => {
                      if (!Array.isArray(hits) || hits.length === 0) return null;
                      const label = RULE_BUCKET_LABELS[key] || key.replace(/_/g, " ");
                      return (
                        <span
                          key={key}
                          className="rounded-lg border border-amber-400/30 bg-amber-500/15 px-2 py-1 text-[10px] font-medium text-amber-100/95"
                          title={JSON.stringify(hits)}
                        >
                          {label}
                        </span>
                      );
                    })}
                    {!Object.values(rh).some((h) => Array.isArray(h) && h.length) && (
                      <span className="text-[11px] text-cx-fgDim">No rule buckets fired on this analysis.</span>
                    )}
                  </div>
                </div>

                {hypotheses.length > 0 && (
                  <div>
                    <p className="mb-2 text-2xs uppercase tracking-wider text-cx-fgDim">Likely causes (rules engine)</p>
                    <ul className="space-y-1.5">
                      {hypotheses.map((h) => (
                        <li
                          key={h}
                          className="flex gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-2 text-[11px] leading-snug text-cx-fgMuted"
                        >
                          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400/90" />
                          <span>{humanizeHypothesis(h)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {Array.isArray(detail.line_evaluations) && detail.line_evaluations.length > 0 && (
                  <div>
                    <p className="mb-2 text-2xs uppercase tracking-wider text-cx-fgDim">Line-level review</p>
                    <div className="max-h-40 space-y-2 overflow-y-auto rounded-xl border border-white/10 bg-black/25 p-2">
                      {detail.line_evaluations.map((line, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-white/5 bg-white/[0.03] px-2 py-2 text-[11px]"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="font-mono text-cx-fg">Line {line.line_number}</span>
                            <span className="font-mono text-cyan-200/90">{line.procedure_code}</span>
                            <span className="text-cx-fgDim">score {line.line_score ?? "—"}</span>
                          </div>
                          {Array.isArray(line.flags) && line.flags.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {line.flags.map((f) => (
                                <span
                                  key={f}
                                  className="rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] text-rose-100/90"
                                >
                                  {f}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-[10px] leading-relaxed text-cx-fgDim">
                  Scores and flags are produced by the deterministic coding engine (not generative text). Use{" "}
                  <strong className="text-cx-fg">Focus</strong> on the workbench row to sync explanation and
                  investigations.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

/** Full-screen themed animation while the on-demand coding pipeline runs (cx void / cyan / violet glass). */
function PipelineRunOverlay({ phase, message }) {
  const running = phase === "running";
  const success = phase === "success";
  const err = phase === "error";

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pipeline-run-title"
      className="fixed inset-0 z-[200] flex items-center justify-center overflow-hidden px-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="absolute inset-0 bg-cx-void/92 backdrop-blur-md" />
      <div
        className="pointer-events-none absolute inset-0 bg-grid-faint bg-grid opacity-40"
        style={{ backgroundSize: "48px 48px" }}
      />
      <div className="pointer-events-none absolute inset-0 bg-mesh-radial" />
      <motion.div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[min(90vw,520px)] w-[min(90vw,520px)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cx-accent/20 animate-pipeline-glow"
        aria-hidden
      />
      <motion.div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[min(70vw,420px)] w-[min(70vw,420px)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cx-accent2/15 blur-3xl"
        animate={{ scale: [1, 1.08, 1], opacity: [0.35, 0.55, 0.35] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
      />

      <div className="relative z-10 w-full max-w-lg">
        <motion.div
          layout
          className="relative overflow-hidden rounded-2xl border border-cx-accent/25 bg-cx-panel/95 px-8 py-10 shadow-[0_0_0_1px_rgba(94,200,242,0.06),0_24px_80px_-24px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.06)]"
          initial={{ y: 28, scale: 0.96 }}
          animate={{ y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 320, damping: 28 }}
        >
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
            <div className="absolute inset-0 bg-gradient-to-br from-cx-accent/[0.07] via-transparent to-cx-accent2/[0.06]" />
            {running && (
              <motion.div
                className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-transparent via-cx-accent/25 to-transparent"
                animate={{ y: ["-30%", "130%"] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
              />
            )}
          </div>

          <div className="relative flex flex-col items-center text-center">
            {running && (
              <>
                <div className="relative mb-8 h-28 w-28">
                  <motion.div
                    className="absolute inset-0 rounded-full"
                    style={{
                      background: "conic-gradient(from 0deg, rgba(94,200,242,0.95), rgba(155,139,212,0.75), rgba(94,200,242,0.35), rgba(94,200,242,0.95))",
                    }}
                    animate={{ rotate: 360 }}
                    transition={{ duration: 5.5, repeat: Infinity, ease: "linear" }}
                  />
                  <div className="absolute inset-[3px] flex items-center justify-center rounded-full bg-cx-deep">
                    <motion.div
                      animate={{ scale: [1, 1.06, 1] }}
                      transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                    >
                      <FlaskConical className="h-11 w-11 text-cx-accent" strokeWidth={1.5} />
                    </motion.div>
                  </div>
                  <motion.div
                    className="pointer-events-none absolute inset-0"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 14, repeat: Infinity, ease: "linear" }}
                  >
                    <span className="absolute left-1/2 top-0 h-2 w-2 -translate-x-1/2 rounded-full bg-cx-accent shadow-[0_0_14px_rgba(94,200,242,0.95)]" />
                    <span className="absolute bottom-2 left-2 h-1.5 w-1.5 rounded-full bg-cx-accent2/90 shadow-[0_0_10px_rgba(155,139,212,0.8)]" />
                    <span className="absolute right-2 top-1/3 h-1.5 w-1.5 rounded-full bg-cyan-300/80" />
                  </motion.div>
                </div>
                <p id="pipeline-run-title" className="font-display text-lg font-semibold tracking-tight text-cx-fg">
                  Coding intelligence pipeline
                </p>
                <p className="mt-2 font-mono text-sm text-cx-fgMuted">
                  <span className="inline-block bg-gradient-to-r from-cx-fgDim via-cx-accent to-cx-fgDim bg-[length:220%_100%] bg-clip-text text-transparent animate-pipeline-shimmer">
                    Scoring claim · peer context · anomaly rules
                  </span>
                </p>
                <ul className="mt-6 w-full space-y-2 text-left text-[12px] text-cx-fgMuted">
                  {["Normalize lines & modifiers", "Intensity vs peer specialty", "Persist anomaly analysis"].map(
                    (step, i) => (
                      <motion.li
                        key={step}
                        initial={{ opacity: 0, x: -12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.15 + i * 0.2, duration: 0.4 }}
                        className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-2"
                      >
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-cx-accent/35 bg-cx-accent/10 text-[10px] font-mono text-cx-accent">
                          {i + 1}
                        </span>
                        {step}
                      </motion.li>
                    ),
                  )}
                </ul>
              </>
            )}

            {success && (
              <motion.div
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 400, damping: 22 }}
                className="flex flex-col items-center"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 500, damping: 15, delay: 0.05 }}
                >
                  <CheckCircle2 className="h-20 w-20 text-cx-success drop-shadow-[0_0_24px_rgba(62,207,155,0.55)]" strokeWidth={1.25} />
                </motion.div>
                <p id="pipeline-run-title" className="mt-6 font-display text-xl font-semibold text-cx-fg">
                  Analysis complete
                </p>
                <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-cx-fgMuted">
                  Workbench and claim inspector will refresh with the latest scores and rule hits.
                </p>
                {message ? (
                  <p className="mt-4 rounded-lg border border-cx-success/25 bg-cx-success/10 px-3 py-2 font-mono text-[11px] text-emerald-200/95">
                    {message}
                  </p>
                ) : null}
              </motion.div>
            )}

            {err && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col items-center"
              >
                <div className="flex h-16 w-16 items-center justify-center rounded-full border border-cx-danger/40 bg-cx-danger/15">
                  <AlertTriangle className="h-9 w-9 text-cx-danger" strokeWidth={1.5} />
                </div>
                <p id="pipeline-run-title" className="mt-5 font-display text-lg font-semibold text-cx-fg">
                  Pipeline couldn&apos;t finish
                </p>
                <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-cx-fgMuted">
                  Check the claim UUID belongs to the selected provider, then try again.
                </p>
                {message ? (
                  <p className="mt-4 max-h-32 overflow-auto rounded-lg border border-cx-danger/30 bg-cx-danger/10 px-3 py-2 text-left font-mono text-[11px] text-rose-100/95">
                    {message}
                  </p>
                ) : null}
              </motion.div>
            )}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

export function CodingIntelligencePage() {
  const { providerId } = useOutletContext();
  const pid = providerId?.trim() || "";

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  const [workbench, setWorkbench] = useState(null);
  const [policyGaps, setPolicyGaps] = useState(null);
  const [interventionQueue, setInterventionQueue] = useState(null);
  const [reviews, setReviews] = useState(null);
  const [runs, setRuns] = useState(null);

  const [summary, setSummary] = useState(null);
  const [behavior, setBehavior] = useState(null);
  const [trend, setTrend] = useState(null);
  const [drift, setDrift] = useState(null);
  const [linkage, setLinkage] = useState(null);
  const [peer, setPeer] = useState(null);
  const [financial, setFinancial] = useState(null);
  const [investigations, setInvestigations] = useState(null);

  const [analysisId, setAnalysisId] = useState("");
  const [selectedClaimId, setSelectedClaimId] = useState("");
  const [explanation, setExplanation] = useState(null);
  const [explanationErr, setExplanationErr] = useState("");

  const [interventionId, setInterventionId] = useState("");
  const [outcomes, setOutcomes] = useState(null);
  const [outcomeErr, setOutcomeErr] = useState("");

  const [pipelineClaimId, setPipelineClaimId] = useState("");
  const [pipelineBusy, setPipelineBusy] = useState(false);
  const [pipelineMsg, setPipelineMsg] = useState("");
  const [pipelineAnimPhase, setPipelineAnimPhase] = useState("idle");

  const [invTitle, setInvTitle] = useState("Coding intensity review");
  const [invBusy, setInvBusy] = useState(false);
  const [invMsg, setInvMsg] = useState("");

  const [claimIdList, setClaimIdList] = useState(null);
  const [claimIdListErr, setClaimIdListErr] = useState("");

  const [inspectorClaimId, setInspectorClaimId] = useState("");
  const [inspectorClaimNumber, setInspectorClaimNumber] = useState("");
  const [inspectorServiceFrom, setInspectorServiceFrom] = useState("");
  const [claimInspectorDetail, setClaimInspectorDetail] = useState(null);
  const [claimInspectorLoading, setClaimInspectorLoading] = useState(false);
  const [claimInspectorErr, setClaimInspectorErr] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setErr("");
      try {
        const wbUrl = pid
          ? `/coding-intelligence/claims/workbench?provider_id=${encodeURIComponent(pid)}`
          : "/coding-intelligence/claims/workbench";
        const [wb, pg, iq, rv, rn] = await Promise.all([
          api(wbUrl),
          api("/coding-intelligence/policy-gaps"),
          api("/coding-intelligence/interventions/queue"),
          api("/coding-intelligence/reviews/history"),
          pid
            ? api(`/coding-intelligence/runs?provider_id=${encodeURIComponent(pid)}&limit=15`)
            : api("/coding-intelligence/runs?limit=15"),
        ]);
        if (cancelled) return;
        setWorkbench(wb);
        setPolicyGaps(pg);
        setInterventionQueue(iq);
        setReviews(rv);
        setRuns(rn);
        const first = wb?.items?.[0];
        if (first) {
          setAnalysisId((prev) => prev || first.analysis_id);
          setSelectedClaimId((c) => c || first.claim_id);
        }

        if (pid) {
          const [sm, b, tr, dr, lk, pr, fi, inv] = await Promise.all([
            api(`/coding-intelligence/providers/${pid}/recommendation-summary`),
            api(`/coding-intelligence/providers/${pid}/behavior-profile`),
            api(`/coding-intelligence/providers/${pid}/coding-intensity-trend`),
            api(`/coding-intelligence/providers/${pid}/drift?months=12`),
            api(`/coding-intelligence/providers/${pid}/denial-pend-appeal-linkage`),
            api(`/coding-intelligence/providers/${pid}/peer-comparison`),
            api(`/coding-intelligence/financial-impact/${pid}`),
            api(`/coding-intelligence/investigations?provider_id=${encodeURIComponent(pid)}`),
          ]);
          if (!cancelled) {
            setSummary(sm);
            setBehavior(b);
            setTrend(tr);
            setDrift(dr);
            setLinkage(lk);
            setPeer(pr);
            setFinancial(fi);
            setInvestigations(inv);
          }
        } else {
          setSummary(null);
          setBehavior(null);
          setTrend(null);
          setDrift(null);
          setLinkage(null);
          setPeer(null);
          setFinancial(null);
          setInvestigations(null);
        }
      } catch (e) {
        if (!cancelled) setErr(String(e.message || e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pid, reloadToken]);

  useEffect(() => {
    if (!analysisId?.trim()) {
      setExplanation(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setExplanationErr("");
      try {
        const ex = await api(`/coding-intelligence/explanations/${analysisId.trim()}`);
        if (!cancelled) setExplanation(ex);
      } catch (e) {
        if (!cancelled) {
          setExplanation(null);
          setExplanationErr(String(e.message || e));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [analysisId]);

  useEffect(() => {
    if (!interventionId?.trim()) {
      setOutcomes(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setOutcomeErr("");
      try {
        const o = await api(`/coding-intelligence/outcomes/${interventionId.trim()}`);
        if (!cancelled) setOutcomes(o);
      } catch (e) {
        if (!cancelled) {
          setOutcomes(null);
          setOutcomeErr(String(e.message || e));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [interventionId]);

  useEffect(() => {
    if (!inspectorClaimId?.trim()) {
      setClaimInspectorDetail(null);
      setClaimInspectorErr("");
      return;
    }
    let cancelled = false;
    (async () => {
      setClaimInspectorLoading(true);
      setClaimInspectorErr("");
      try {
        const d = await api(`/coding-intelligence/claims/${inspectorClaimId.trim()}/anomaly`);
        if (!cancelled) setClaimInspectorDetail(d);
      } catch (e) {
        if (!cancelled) {
          setClaimInspectorDetail(null);
          setClaimInspectorErr(String(e.message || e));
        }
      } finally {
        if (!cancelled) setClaimInspectorLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [inspectorClaimId, reloadToken]);

  const workbenchItems = workbench?.items || [];
  const trendScores = summary?.trend || trend;
  const peerHeadline = summary?.peer || peer;
  const peerZ = peerHeadline?.peer_z_score ?? peer?.peer_z_score ?? trendScores?.peer_z_score;
  const peerPlain =
    peerZ == null
      ? ""
      : Math.abs(peerZ) >= 2
        ? "This provider’s coding intensity is unusually high or low versus same-specialty peers (|z| ≥ 2)."
        : "Roughly within the spread of same-specialty peers for this window.";
  const exposureUsd = financial?.estimated_financial_exposure_usd;
  const exposureNote =
    exposureUsd === 0 || exposureUsd === "0" || Number(exposureUsd) === 0
      ? "Modeled exposure uses peer z-score; it stays at $0 when z is not above the formula’s threshold (not “no financial activity”)."
      : null;

  useEffect(() => {
    if (pipelineAnimPhase === "idle") {
      document.body.style.overflow = "";
    } else {
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [pipelineAnimPhase]);

  async function runPipeline(claimIdOverride) {
    const id = String(claimIdOverride ?? pipelineClaimId).trim();
    if (!id) return;
    setPipelineBusy(true);
    setPipelineMsg("");
    setPipelineAnimPhase("running");
    const start = Date.now();
    const minRunningMs = 2600;
    try {
      const r = await api(`/coding-intelligence/runs/claim/${id}`, { method: "POST" });
      setPipelineMsg(`Run ${r.run_id}: ${r.status}`);
      setReloadToken((t) => t + 1);
      const elapsed = Date.now() - start;
      if (elapsed < minRunningMs) {
        await new Promise((res) => setTimeout(res, minRunningMs - elapsed));
      }
      setPipelineAnimPhase("success");
      await new Promise((res) => setTimeout(res, 1300));
    } catch (e) {
      const msg = String(e.message || e);
      setPipelineMsg(msg);
      const elapsed = Date.now() - start;
      const minErrMs = 2000;
      if (elapsed < minErrMs) {
        await new Promise((res) => setTimeout(res, minErrMs - elapsed));
      }
      setPipelineAnimPhase("error");
      await new Promise((res) => setTimeout(res, 2200));
    } finally {
      setPipelineAnimPhase("idle");
      setPipelineBusy(false);
    }
  }

  async function fetchClaimIdsForProvider() {
    if (!pid) return;
    setClaimIdListErr("");
    setClaimIdList(null);
    try {
      const data = await api(`/coding-intelligence/providers/${encodeURIComponent(pid)}/claims?limit=30`);
      setClaimIdList(data?.items || []);
    } catch (e) {
      setClaimIdListErr(String(e.message || e));
    }
  }

  async function openInvestigation() {
    if (!pid || !selectedClaimId || !analysisId) {
      setInvMsg("Select a provider, claim, and analysis from the workbench.");
      return;
    }
    setInvBusy(true);
    setInvMsg("");
    try {
      await api("/coding-intelligence/investigations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          claim_id: selectedClaimId,
          provider_id: pid,
          anomaly_analysis_id: analysisId,
          title: invTitle || "Coding intensity investigation",
        }),
      });
      setInvMsg("Investigation opened.");
      const inv = await api(`/coding-intelligence/investigations?provider_id=${encodeURIComponent(pid)}`);
      setInvestigations(inv);
    } catch (e) {
      setInvMsg(String(e.message || e));
    } finally {
      setInvBusy(false);
    }
  }

  return (
    <div className="space-y-6 md:space-y-8">
      <header className="relative overflow-hidden rounded-2xl border border-cx-border/80 bg-gradient-to-br from-cx-panel via-cx-deep/80 to-cx-deep p-6 md:p-8">
        <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-cx-accent/10 blur-3xl" />
        <p className="text-2xs font-medium uppercase tracking-[0.2em] text-cx-accent">Provider coding behavior</p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-cx-fg md:text-3xl">
          Coding intensity workbench
        </h1>
        <p className="mt-2 max-w-3xl text-[13px] leading-relaxed text-cx-fgMuted">
          Live detection and investigation for upcoding signals, modifier and unit anomalies, site-of-care shifts, and
          reimbursement drift. Tie findings to investigations, peer context, and next-best actions — not a passive
          dashboard.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setReloadToken((t) => t + 1)}
            className="inline-flex items-center gap-2 rounded-xl border border-cx-border bg-white/[0.04] px-4 py-2 text-[13px] text-cx-fg transition-colors hover:border-cx-borderStrong"
          >
            <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
            Refresh data
          </button>
          {!pid && (
            <span className="text-[12px] text-amber-200/90">
              Select a <strong className="text-cx-fg">provider</strong> in the top bar for profile, drift, peer, and
              investigations.
            </span>
          )}
        </div>
      </header>

      {loading && <LoadingBar label="Loading coding intensity workbench" />}
      {err && (
        <p className="rounded-xl border border-cx-danger/35 bg-cx-danger/10 px-4 py-3 text-[13px] text-cx-danger">
          {err}
        </p>
      )}

      {!loading && !err && (
        <aside className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.07] px-4 py-3 text-[12px] leading-relaxed text-amber-100/95">
          <p className="font-medium text-amber-50">Why some panels look empty</p>
          <p className="mt-1 text-amber-100/85">
            This screen is <strong className="text-amber-50">data-driven</strong>, not decorative. The{" "}
            <strong className="text-amber-50">flagged-claims table</strong> only fills after{" "}
            <strong className="text-amber-50">anomaly analyses</strong> exist (ingestion runs the pipeline, or use{" "}
            <strong className="text-amber-50">Run analysis</strong> with a <strong className="text-amber-50">claim UUID</strong>{" "}
            for the selected provider). Policy gaps, recommendations, adjudication linkage, and investigations also stay
            empty until those records exist in the API. Sections below spell out what each block means when data is
            present.
          </p>
        </aside>
      )}

      {pid && trendScores && (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <ScoreChip
            label="Coding intensity score"
            value={trendScores.coding_intensity_score != null ? Number(trendScores.coding_intensity_score).toFixed(1) : "—"}
            tone={trendScores.coding_intensity_score >= 70 ? "high" : "default"}
          />
          <ScoreChip
            label="Peer deviation"
            value={trendScores.peer_deviation_score != null ? Number(trendScores.peer_deviation_score).toFixed(1) : "—"}
            tone={trendScores.peer_deviation_score >= 60 ? "high" : "default"}
          />
          <ScoreChip
            label="Peer z-score"
            value={trendScores.peer_z_score != null ? Number(trendScores.peer_z_score).toFixed(2) : "—"}
            tone={Math.abs(trendScores.peer_z_score || 0) >= 2 ? "high" : "ok"}
          />
          <ScoreChip
            label="Reimbursement risk"
            value={
              trendScores.reimbursement_risk_score != null
                ? Number(trendScores.reimbursement_risk_score).toFixed(1)
                : "—"
            }
          />
        </section>
      )}

      {pid && peerHeadline && (
        <div className="space-y-2">
          {peerPlain && <p className="text-[12px] text-cx-fgMuted">{peerPlain}</p>}
          <div className="flex flex-wrap gap-2 text-[12px] text-cx-fgMuted">
            <span className="rounded-lg border border-cx-border/60 bg-white/[0.02] px-2 py-1 font-mono text-[11px]">
              Segment {peerHeadline.segment_key?.slice(0, 42)}
              {peerHeadline.segment_key?.length > 42 ? "…" : ""}
            </span>
            {peerHeadline.outside_expected_band && (
              <span className="rounded-lg border border-cx-danger/30 bg-cx-danger/10 px-2 py-1 text-cx-danger">
                Outside peer band
              </span>
            )}
            {peerHeadline.percentile_among_specialty_peers != null && (
              <span className="rounded-lg border border-cx-border/60 px-2 py-1">
                Percentile (specialty peers): {peerHeadline.percentile_among_specialty_peers}%
              </span>
            )}
          </div>
        </div>
      )}

      <Section id="workbench" icon={Target} eyebrow="Detection" title="Flagged claims & anomaly workbench">
        <p className="mb-4 text-[12px] leading-relaxed text-cx-fgMuted">
          <strong className="text-cx-fg">Provider</strong> is chosen in the <strong className="text-cx-fg">top bar</strong>
          — not on this page. When a provider is selected, this table lists{" "}
          <strong className="text-cx-fg">flagged analyses for that provider only</strong>, aligned with profile, drift,
          peer, adjudication linkage, financial impact, and investigations below. With no provider selected, you see{" "}
          <strong className="text-cx-fg">recent flags across all providers</strong> for triage. Pick a row (
          <strong className="text-cx-fg">Focus</strong>) to drive explanation/trace and to open an investigation; you do
          not paste claim IDs unless you use &quot;Run analysis&quot; for a specific claim UUID.
        </p>
        {workbenchItems.length === 0 ? (
          <div className="rounded-xl border border-cx-border/70 bg-cx-deep/40 px-4 py-4 text-[13px] leading-relaxed text-cx-fgMuted">
            <p className="font-medium text-cx-fg">Nothing to show yet</p>
            <p className="mt-2">
              {pid ? (
                <>
                  There are <strong className="text-cx-fg">no saved anomaly analyses</strong> for the provider in the
                  top bar. That usually means the coding pipeline has not run for their claims in this environment.
                </>
              ) : (
                <>
                  Select a <strong className="text-cx-fg">provider</strong> in the top bar to scope the table, or leave
                  it unset to see recent flags from <strong className="text-cx-fg">all</strong> providers.
                </>
              )}
            </p>
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-[12px]">
              <li>
                Paste a <strong className="text-cx-fg">claim UUID</strong> that belongs to this provider →{" "}
                <strong className="text-cx-fg">Run analysis</strong> (creates a row here).
              </li>
              <li>Or ingest claims via the API so the pipeline runs automatically.</li>
              <li>Ensure the database was seeded and migrations applied so claims and analyses exist.</li>
            </ol>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-cx-line text-2xs uppercase tracking-wider text-cx-fgDim">
                  <th className="pb-2 pr-4 font-medium">Claim</th>
                  <th className="pb-2 pr-4 font-medium">Suspicion</th>
                  <th className="pb-2 pr-4 font-medium">Severity</th>
                  <th className="pb-2 pr-4 font-medium">Peer z</th>
                  <th className="pb-2 pr-4 font-medium">Analyzed</th>
                  <th className="pb-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {workbenchItems.map((row) => {
                  const cs = row.composite_scores || {};
                  const sev = cs.severity_score ?? row.severity_score;
                  const pz = cs.peer_z_score;
                  return (
                    <tr key={row.analysis_id} className="border-b border-cx-line/80">
                      <td className="py-2 pr-4 font-mono text-cx-fg">{row.claim_number}</td>
                      <td className="py-2 pr-4 tabular-nums text-cx-fg">{Number(row.claim_suspicion_score).toFixed(2)}</td>
                      <td className="py-2 pr-4 tabular-nums text-cx-fg">
                        {sev != null ? Number(sev).toFixed(1) : "—"}
                      </td>
                      <td className="py-2 pr-4 font-mono text-[12px] text-cx-fgMuted">
                        {pz != null ? Number(pz).toFixed(2) : "—"}
                      </td>
                      <td className="py-2 pr-4 text-[12px] text-cx-fgMuted">{row.analyzed_at}</td>
                      <td className="py-2">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setAnalysisId(row.analysis_id);
                              setSelectedClaimId(row.claim_id);
                              setInspectorClaimId(row.claim_id);
                              setInspectorClaimNumber(row.claim_number || "");
                              setInspectorServiceFrom("");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-cx-accent/40 bg-cx-accent/10 px-2 py-1 text-2xs text-cx-accent transition-colors hover:border-cx-accent"
                          >
                            Focus <ArrowRight className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAnalysisId(row.analysis_id);
                              setSelectedClaimId(row.claim_id);
                              setInspectorClaimId(row.claim_id);
                              setInspectorClaimNumber(row.claim_number || "");
                              setInspectorServiceFrom("");
                              document.getElementById("explanation")?.scrollIntoView({ behavior: "smooth" });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-cx-border px-2 py-1 text-2xs text-cx-fgMuted hover:border-cx-borderStrong"
                          >
                            Trace
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-6 border-t border-cx-line/80 pt-6">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_min(380px,100%)] lg:items-start">
            <div className="space-y-4">
              <p className="text-2xs uppercase tracking-wider text-cx-fgDim">On-demand pipeline</p>
              {pid && (
                <div className="mb-1">
                  <button
                    type="button"
                    onClick={fetchClaimIdsForProvider}
                    className="text-[12px] text-cx-accent underline-offset-2 hover:underline"
                  >
                    Load claim UUIDs for selected provider
                  </button>
                  {claimIdListErr && <p className="mt-1 text-[12px] text-cx-danger">{claimIdListErr}</p>}
                  {claimIdList?.length > 0 && (
                    <ul className="mt-3 max-h-52 space-y-1 overflow-auto rounded-xl border border-cx-border/50 bg-cx-deep/50 p-2 text-[11px] text-cx-fgMuted">
                      {claimIdList.map((c) => {
                        const sel = inspectorClaimId === c.claim_id;
                        return (
                          <li key={c.claim_id}>
                            <button
                              type="button"
                              onClick={() => {
                                setInspectorClaimId(c.claim_id);
                                setInspectorClaimNumber(c.claim_number || "");
                                setInspectorServiceFrom(c.service_from || "");
                                setPipelineClaimId(c.claim_id);
                              }}
                              className={`flex w-full flex-col rounded-lg border px-2.5 py-2 text-left transition sm:flex-row sm:items-center sm:justify-between sm:gap-2 ${
                                sel
                                  ? "border-cyan-500/50 bg-cyan-500/10 shadow-[0_0_20px_-8px_rgba(34,211,238,0.5)]"
                                  : "border-transparent bg-white/[0.02] hover:border-cx-border/60 hover:bg-white/[0.04]"
                              }`}
                            >
                              <span className="font-medium text-cx-fg">{c.claim_number}</span>
                              <span className="font-mono text-[10px] text-cx-fgDim">{c.claim_id}</span>
                              {c.service_from ? (
                                <span className="text-[10px] text-cx-fgDim sm:ml-auto">svc {c.service_from}</span>
                              ) : null}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={pipelineClaimId}
                  onChange={(e) => setPipelineClaimId(e.target.value)}
                  placeholder="Claim UUID"
                  className="min-w-[200px] flex-1 rounded-xl border border-cx-border bg-cx-deep/60 px-3 py-2 font-mono text-[12px] text-cx-fg placeholder:text-cx-fgDim"
                />
                <button
                  type="button"
                  disabled={pipelineBusy}
                  onClick={() => runPipeline()}
                  className="inline-flex items-center gap-2 rounded-xl border border-cx-border bg-white/[0.04] px-3 py-2 text-[12px] text-cx-fg hover:border-cx-borderStrong disabled:opacity-50"
                >
                  <FlaskConical className="h-4 w-4" />
                  {pipelineBusy ? "Running…" : "Run analysis"}
                </button>
              </div>
              {pipelineMsg && <p className="text-[12px] text-cx-fgMuted">{pipelineMsg}</p>}
              <p className="text-[11px] leading-snug text-cx-fgDim">
                Example claim UUID{" "}
                <code className="rounded bg-white/[0.06] px-1 font-mono text-cx-fg">
                  cafe0001-0000-4000-8000-000000000001
                </code>{" "}
                is present only after a <strong className="text-cx-fg">fresh</strong> seed. If Postgres already had data
                from an older image, that id may be missing — use <strong className="text-cx-fg">Load claim UUIDs</strong>{" "}
                above, or reset the DB volume (e.g. <code className="font-mono text-[10px]">docker compose down -v</code>{" "}
                then up) and run seed again.
              </p>
              <div>
                <p className="mb-2 text-2xs uppercase tracking-wider text-cx-fgDim">Recent pipeline runs</p>
                {runs?.items?.length ? (
                  <ul className="max-h-32 space-y-1 overflow-auto text-[12px] text-cx-fgMuted">
                    {runs.items.map((r) => (
                      <li key={r.run_id} className="font-mono">
                        {r.status} · {r.trigger_event_type} · {r.run_id.slice(0, 8)}…
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[12px] text-cx-fgDim">No runs recorded.</p>
                )}
              </div>
            </div>

            <ClaimInspectorPanel
              claimNumber={inspectorClaimNumber}
              serviceFrom={inspectorServiceFrom}
              detail={claimInspectorDetail}
              loading={claimInspectorLoading}
              err={claimInspectorErr}
              pipelineBusy={pipelineBusy}
              onUseForRun={() => runPipeline(inspectorClaimId)}
            />
          </div>
        </div>
      </Section>

      {pid && (
        <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
          <Section id="profile" icon={Activity} eyebrow="Longitudinal" title="Provider coding behavior profile">
            {!behavior?.profile ? (
              <div className="text-[13px] leading-relaxed text-cx-fgMuted">
                <p>
                  <strong className="text-cx-fg">What this is:</strong> a rolling snapshot of code mix and adjudication
                  counts after the pipeline has refreshed the profile.
                </p>
                <p className="mt-2">
                  <strong className="text-cx-fg">Why it’s empty:</strong> no{" "}
                  <code className="text-cx-fg">ProviderBehaviorProfile</code> row for this provider yet. Run{" "}
                  <strong className="text-cx-fg">Run analysis</strong> on one of their claims (or ingest claims) so the
                  pipeline can write a profile.
                </p>
              </div>
            ) : (
              <div className="space-y-5 text-[13px]">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-cx-border/60 bg-gradient-to-br from-white/[0.06] to-transparent p-4">
                    <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Rolling period</p>
                    <p className="mt-1 font-mono text-sm text-cx-fg">
                      {behavior.profile.period_start} <span className="text-cx-fgDim">→</span> {behavior.profile.period_end}
                    </p>
                    <p className="mt-2 text-[11px] leading-snug text-cx-fgDim">
                      Window used for mix, adjudication counts, and drift flags stored on the profile.
                    </p>
                  </div>
                  <div className="rounded-xl border border-cx-border/60 bg-gradient-to-br from-rose-500/[0.07] via-transparent to-violet-500/[0.06] p-4">
                    <ClaimsStatusDistribution
                      denial={behavior.profile.denial_count}
                      pend={behavior.profile.pend_count}
                      appeal={behavior.profile.appeal_count}
                      overturn={behavior.profile.overturn_count ?? 0}
                    />
                  </div>
                </div>

                {drift?.monthly_series?.length ? (
                  <MonthlyIntensityBarChart
                    series={drift.monthly_series}
                    events={
                      behavior.profile.drift_flags?.operational_system_events ||
                      drift.operational_system_events
                    }
                  />
                ) : (
                  <p className="rounded-lg border border-dashed border-cx-border/60 px-3 py-2 text-[12px] text-cx-fgDim">
                    Monthly intensity bars appear when enough claim lines exist across calendar months. The{" "}
                    <strong className="text-cx-fg">Drift</strong> panel below uses the same series.
                  </p>
                )}

                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-cx-border/50 bg-white/[0.02] p-4">
                    <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Peer intensity z (profile)</p>
                    <p className="mb-3 text-[11px] text-cx-fgDim">
                      Stored on the profile for longitudinal monitoring — values beyond ±2 often warrant review.
                    </p>
                    <ZScoreSpectrum
                      z={behavior.profile.drift_flags?.intensity_z_vs_peers ?? 0}
                      label={null}
                    />
                    {behavior.profile.drift_flags?.flag ? (
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <span className="text-2xs uppercase text-cx-fgDim">Flag</span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            String(behavior.profile.drift_flags.flag).includes("outside")
                              ? "border-rose-500/50 bg-rose-500/15 text-rose-200"
                              : "border-cx-border bg-white/[0.05] text-cx-fgMuted"
                          }`}
                        >
                          {behavior.profile.drift_flags.flag}
                        </span>
                      </div>
                    ) : null}
                  </div>
                  <div className="rounded-xl border border-sky-500/20 bg-sky-500/[0.04] p-4">
                    <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Operational / system events</p>
                    {Array.isArray(behavior.profile.drift_flags?.operational_system_events) &&
                    behavior.profile.drift_flags.operational_system_events.length > 0 ? (
                      <ul className="mt-2 space-y-2">
                        {behavior.profile.drift_flags.operational_system_events.map((ev, i) => (
                          <li
                            key={i}
                            className="flex flex-col gap-0.5 rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[12px]"
                          >
                            <span className="font-mono text-[11px] text-sky-300">{ev.occurred_on ?? "—"}</span>
                            <span className="text-cx-fg">{ev.label ?? "Event"}</span>
                            {ev.impact ? (
                              <span className="text-[11px] text-cx-fgDim">
                                Impact: <span className="text-amber-200/90">{ev.impact}</span>
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-[12px] text-cx-fgDim">
                        No operational events on file — add entries under drift_flags.operational_system_events as needed.
                      </p>
                    )}
                    <p className="mt-3 text-[10px] leading-relaxed text-cx-fgDim">
                      Use these to explain shifts that are not clinical (fee schedule, E/M weights, releases).
                    </p>
                  </div>
                </div>

                <details className="text-[11px] text-cx-fgDim">
                  <summary className="cursor-pointer text-cx-accent">Raw drift_flags (auditors)</summary>
                  <div className="mt-2">
                    <JsonBlock data={behavior.profile.drift_flags || {}} />
                  </div>
                </details>
              </div>
            )}
          </Section>

          <Section id="drift" icon={Zap} eyebrow="Drift" title="Code mix & intensity drift">
            {!drift?.monthly_series?.length ? (
              <p className="text-[13px] text-cx-fgMuted">
                Not enough claim lines across months to build a series. Add more historical claims for this provider.
              </p>
            ) : (
              <div className="space-y-4 text-[13px]">
                <div className="rounded-2xl border border-cyan-500/20 bg-gradient-to-r from-cyan-500/[0.08] via-violet-500/[0.06] to-fuchsia-500/[0.05] p-4 ring-1 ring-inset ring-white/[0.04]">
                  <p className="text-2xs font-semibold uppercase tracking-[0.2em] text-cyan-200/70">Drift snapshot</p>
                  <p className="mt-2 leading-relaxed text-cx-fgMuted">
                    <strong className="text-cx-fg">Pattern:</strong>{" "}
                    <span className="rounded-md border border-white/10 bg-black/20 px-2 py-0.5 font-medium text-violet-100">
                      {drift.pattern_summary}
                    </span>
                    {drift.month_over_month?.length > 0 && (
                      <>
                        {" "}
                        <span className="text-cx-fgDim">·</span> latest MoM intensity:{" "}
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[12px] font-semibold tabular-nums ${
                            Number(drift.month_over_month[drift.month_over_month.length - 1]?.intensity_proxy_delta_pct) > 0
                              ? "border-rose-400/30 bg-rose-500/15 text-rose-100"
                              : Number(drift.month_over_month[drift.month_over_month.length - 1]?.intensity_proxy_delta_pct) < 0
                                ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-100"
                                : "border-white/10 bg-white/[0.06] text-cx-fg"
                          }`}
                        >
                          {Number(drift.month_over_month[drift.month_over_month.length - 1]?.intensity_proxy_delta_pct) > 0
                            ? "+"
                            : ""}
                          {drift.month_over_month[drift.month_over_month.length - 1]?.intensity_proxy_delta_pct}%
                        </span>
                      </>
                    )}
                  </p>
                </div>
                {drift.sudden_change_note && (
                  <p className="rounded-lg border border-amber-500/25 bg-amber-500/[0.06] px-3 py-2 text-[12px] leading-relaxed text-cx-fgMuted">
                    {drift.sudden_change_note}
                  </p>
                )}
                {Array.isArray(drift.operational_system_events) && drift.operational_system_events.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-2xs font-semibold uppercase tracking-[0.18em] text-sky-200/70">
                      Operational / system events
                    </p>
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {drift.operational_system_events.map((ev, i) => (
                        <li
                          key={i}
                          className="flex flex-col gap-1 rounded-xl border border-sky-500/20 bg-gradient-to-br from-sky-500/[0.08] to-transparent px-3 py-2.5 text-[12px] ring-1 ring-inset ring-white/[0.04]"
                        >
                          <span className="font-mono text-[11px] text-sky-100/90">{ev.occurred_on ?? "—"}</span>
                          <span className="font-medium leading-snug text-cx-fg">{ev.label ?? "event"}</span>
                          {ev.impact ? (
                            <span className="text-[11px] leading-snug text-cx-fgDim">Impact: {ev.impact}</span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {drift.code_family_migration && !drift.code_family_migration.note && (
                  <p className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-3 py-2 text-[12px] text-cx-fgMuted ring-1 ring-inset ring-white/[0.04]">
                    <span className="font-medium text-emerald-100/90">E/M migration:</span> higher-level share (99214+):{" "}
                    <span className="font-mono text-emerald-50">{drift.code_family_migration.higher_em_share_last ?? "—"}</span>{" "}
                    <span className="text-cx-fgDim">(Δ</span>{" "}
                    <span className="font-mono text-cyan-100/90">{drift.code_family_migration.migration_delta ?? "—"}</span>{" "}
                    <span className="text-cx-fgDim">vs first month)</span>
                  </p>
                )}
                <DriftSectionTables drift={drift} />
                <details className="text-[12px] text-cx-fgDim">
                  <summary className="cursor-pointer text-cx-accent">Technical JSON (auditors)</summary>
                  <div className="mt-2">
                    <JsonBlock data={drift} />
                  </div>
                </details>
              </div>
            )}
          </Section>
        </div>
      )}

      {pid && (
        <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
          <Section id="trend" icon={TrendingUp} eyebrow="Trend" title="Coding intensity trend (window)">
            {trend ? (
              <div className="space-y-4 text-[13px] text-cx-fgMuted">
                <div className="rounded-xl border border-cx-border/50 bg-gradient-to-r from-cyan-500/[0.07] to-violet-500/[0.05] p-4">
                  <p className="text-2xs font-medium uppercase tracking-wider text-cx-fgDim">How to read this panel</p>
                  <ul className="mt-2 list-inside list-disc space-y-1.5 text-[11px] leading-relaxed text-cx-fgMuted">
                    <li>
                      <strong className="text-cx-fg">Scores (0–100)</strong> combine allowed-per-unit vs peers and denial
                      dollars — higher <span className="text-rose-300">reimbursement risk</span> means more financial
                      exposure, not a clinical judgment.
                    </li>
                    <li>
                      <strong className="text-cx-fg">Intensity proxy</strong> is mean allowed ÷ units in the last{" "}
                      <strong className="text-cx-fg">{trend.window_days ?? "—"}</strong> days (not a paid-claim total).
                    </li>
                    <li>
                      Colored <strong className="text-cx-fg">bars</strong> below are 0–100 risk indices. Month-by-month
                      intensity bars live in <strong className="text-cx-fg">Longitudinal</strong> and{" "}
                      <strong className="text-cx-fg">Drift</strong> when history exists.
                    </li>
                  </ul>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-center">
                    <p className="text-2xs uppercase text-cx-fgDim">Intensity proxy</p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-cyan-200">
                      {trend.intensity_proxy?.toFixed?.(2) ?? trend.intensity_proxy}
                    </p>
                    <p className="mt-1 text-[10px] text-cx-fgDim">allowed ÷ units</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-center">
                    <p className="text-2xs uppercase text-cx-fgDim">Denial exposure (approx)</p>
                    <p
                      className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
                        Number(trend.denial_exposure_approx) > 1000 ? "text-rose-300" : "text-amber-200/90"
                      }`}
                    >
                      {trend.denial_exposure_approx}
                    </p>
                    <p className="mt-1 text-[10px] text-cx-fgDim">sum of denial $ in window</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-center">
                    <p className="text-2xs uppercase text-cx-fgDim">Allowed (current window)</p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-cx-fg">
                      {trend.total_allowed_current ?? "—"}
                    </p>
                    <p className="mt-1 text-[10px] text-cx-fgDim">gross allowed on claims</p>
                  </div>
                </div>

                <div className="space-y-4 rounded-xl border border-cx-border/40 bg-black/20 p-4">
                  <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Risk indices (0–100)</p>
                  <MetricBar
                    label="Coding intensity score"
                    value={trend.coding_intensity_score}
                    hint="Higher = farther from typical peer coding economics in this specialty."
                    tone={zScoreTone(trend.peer_z_score)}
                  />
                  <MetricBar
                    label="Peer deviation score"
                    value={trend.peer_deviation_score}
                    hint="Scaled from |z-score| — use peer panel for the exact z."
                    tone={zScoreTone(trend.peer_z_score)}
                  />
                  <MetricBar
                    label="Reimbursement risk score"
                    value={trend.reimbursement_risk_score}
                    hint="Blends denial dollars vs allowed with peer distance — audit prioritization signal."
                    tone={Number(trend.reimbursement_risk_score) >= 60 ? "high" : "elevated"}
                  />
                </div>
              </div>
            ) : (
              <p className="text-[13px] text-cx-fgDim">—</p>
            )}
          </Section>

          <Section id="peer" icon={GitCompare} eyebrow="Peers" title="Peer comparison & benchmarks">
            {peer ? (
              <div className="space-y-4 text-[13px] text-cx-fgMuted">
                <div className="rounded-xl border border-cx-border/50 bg-white/[0.02] p-4">
                  <p className="text-[12px] leading-relaxed">
                    Compares this provider’s <strong className="text-cx-fg">intensity proxy</strong> to other providers
                    in the <strong className="text-cx-fg">same specialty</strong> over the rolling window. Segment:{" "}
                    <code className="rounded bg-white/[0.06] px-1 font-mono text-[11px] text-cx-fgDim">
                      {peer.segment_key?.slice(0, 42)}
                      {(peer.segment_key?.length || 0) > 42 ? "…" : ""}
                    </code>
                  </p>
                  <p className="mt-2 text-[11px] text-cx-fgDim">
                    <strong className="text-cx-fg">How to read:</strong> z near 0 = close to peer mean; beyond ±2 is a
                    statistical outlier (≈ top/bottom few percent if roughly normal). Percentile is your rank among
                    specialty peers by intensity proxy.
                  </p>
                </div>

                {peer.outside_expected_band ? (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-[12px] text-rose-100">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    <span>
                      Outside expected band: |z| ≥ 2 — treat as high priority for coding / documentation review.
                    </span>
                  </div>
                ) : (
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] px-3 py-2 text-[12px] text-emerald-100/90">
                    Within typical statistical range (|z| {"<"} 2) — still review if business rules fire.
                  </div>
                )}

                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-cx-border/60 bg-gradient-to-b from-white/[0.05] to-transparent p-4">
                    <ZScoreSpectrum z={peer.peer_z_score} label="Peer z-score (specialty)" />
                    <div className="mt-4 grid grid-cols-2 gap-3 text-center">
                      <div className="rounded-lg bg-white/[0.04] py-2">
                        <p className="text-2xs uppercase text-cx-fgDim">Percentile</p>
                        <p
                          className={`font-mono text-xl font-bold tabular-nums ${
                            Number(peer.percentile_among_specialty_peers) >= 90
                              ? "text-rose-300"
                              : Number(peer.percentile_among_specialty_peers) <= 10
                                ? "text-sky-300"
                                : "text-cx-fg"
                          }`}
                        >
                          {peer.percentile_among_specialty_peers ?? "—"}
                        </p>
                        <p className="text-[10px] text-cx-fgDim">among peers</p>
                      </div>
                      <div className="rounded-lg bg-white/[0.04] py-2">
                        <p className="text-2xs uppercase text-cx-fgDim">Peer n</p>
                        <p className="font-mono text-xl font-bold tabular-nums text-cx-fg">{peer.peer_sample_size}</p>
                        <p className="text-[10px] text-cx-fgDim">specialty cohort</p>
                      </div>
                    </div>
                  </div>
                  <PeerBenchmarkBullet peer={peer} />
                </div>
              </div>
            ) : (
              <p className="text-[13px] text-cx-fgDim">—</p>
            )}
          </Section>
        </div>
      )}

      {pid && (
        <Section id="linkage" icon={Link2} eyebrow="Adjudication" title="Denial / pend / appeal linkage">
          <AdjudicationLinkagePanel linkage={linkage} />
        </Section>
      )}

      <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
        <Section id="policy-gaps" icon={Scale} eyebrow="Policy" title="Policy gap signals">
          {policyGaps?.items?.length ? (
            <PolicyGapsVisual items={policyGaps.items} />
          ) : (
            <p className="text-[13px] text-cx-fgMuted">
              No policy-gap records loaded (aggregate job / seed). Not an error — just no rows yet.
            </p>
          )}
        </Section>

        <Section id="interventions" icon={Layers} eyebrow="Actions" title="Next-best recommendations queue">
          <RecommendationsQueuePanel interventionQueue={interventionQueue} />
        </Section>
      </div>

      <Section id="investigations" icon={Gavel} eyebrow="Workflow" title="Investigation cases">
        {!pid ? (
          <div className="rounded-xl border border-dashed border-violet-500/30 bg-violet-500/[0.05] px-4 py-4 text-[13px] text-cx-fgMuted">
            Select a <strong className="text-cx-fg">provider</strong> in the top bar to list and open investigations tied
            to that directory entry.
          </div>
        ) : (
          <InvestigationWorkflowPanel
            invTitle={invTitle}
            setInvTitle={setInvTitle}
            selectedClaimId={selectedClaimId}
            analysisId={analysisId}
            invBusy={invBusy}
            invMsg={invMsg}
            openInvestigation={openInvestigation}
            investigations={investigations}
          />
        )}
      </Section>

      <Section id="reviews" icon={Shield} eyebrow="Governance" title="Reviewer & HITL history">
        <HITLHistoryPanel reviews={reviews} />
      </Section>

      {pid && (
        <Section id="financial" icon={Landmark} eyebrow="Impact" title="Severity & financial exposure">
          <FinancialImpactPanel financial={financial} exposureNote={exposureNote} />
        </Section>
      )}

      <Section id="outcomes" icon={Sparkles} eyebrow="Closed loop" title="Outcome tracker">
        <OutcomeTrackerPanel
          interventionId={interventionId}
          setInterventionId={setInterventionId}
          outcomeErr={outcomeErr}
          outcomes={outcomes}
        />
      </Section>

      <Section id="explanation" icon={ScrollText} eyebrow="Traceability" title="Explanation & evidence trace">
        <ExplanationTracePanel
          analysisId={analysisId}
          setAnalysisId={setAnalysisId}
          explanationErr={explanationErr}
          explanation={explanation}
        />
      </Section>

      <Section id="raw" icon={ClipboardList} eyebrow="Debug" title="Raw bundles (optional)">
        <p className="mb-3 text-[12px] text-cx-fgDim">Full API payloads for auditors.</p>
        <details className="group">
          <summary className="cursor-pointer text-[12px] text-cx-accent">Show JSON</summary>
          <div className="mt-3 space-y-4">
            {behavior && <JsonBlock data={behavior} />}
            {trend && <JsonBlock data={trend} />}
          </div>
        </details>
      </Section>

      <AnimatePresence mode="wait">
        {pipelineAnimPhase !== "idle" && (
          <PipelineRunOverlay key="pipeline-run-overlay" phase={pipelineAnimPhase} message={pipelineMsg} />
        )}
      </AnimatePresence>
    </div>
  );
}
