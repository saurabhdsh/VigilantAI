import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { GlassPanel } from "../components/GlassPanel";
import { LoadingBar } from "../components/LoadingBar";
import {
  ActionQueueVisual,
  AnomalyFeed,
  KpiHeroCard,
  OperationalPulse,
  OutcomeBars,
  OutcomeGauge,
  OutcomeRadar,
  TrendSparkline,
} from "../components/overview/OverviewVisuals";
import { api } from "../lib/api";

export function OverviewPage() {
  const [summary, setSummary] = useState(null);
  const [queue, setQueue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  async function load() {
    setLoading(true);
    setErr("");
    try {
      const [s, q] = await Promise.all([api("/dashboard/summary"), api("/dashboard/action-queue")]);
      setSummary(s);
      setQueue(q);
    } catch (e) {
      setErr(String(e.message || e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const outcomes = summary?.business_outcomes || {};
  const costIdx = outcomes.cost_management_index;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-2xs font-medium uppercase tracking-[0.2em] text-cx-fgDim">Platform</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-cx-fg md:text-3xl">
            Command overview
          </h1>
          <p className="mt-1 max-w-2xl text-[13px] text-cx-fgMuted">
            Executive pulse — operational load, strategic outcome indices, anomalies, and prioritized actions.
          </p>
          <TrendSparkline />
        </div>
        <button
          type="button"
          onClick={() => load()}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-cx-border bg-white/[0.03] px-4 py-2 text-2xs font-medium uppercase tracking-wider text-cx-fgMuted transition-colors hover:border-cx-borderStrong hover:text-cx-fg"
        >
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
          Refresh
        </button>
      </div>

      {loading && <LoadingBar label="Loading dashboard" />}
      {err && (
        <p className="rounded-xl border border-cx-danger/35 bg-cx-danger/10 px-4 py-3 text-[13px] text-cx-danger">
          {err}
        </p>
      )}

      {summary && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiHeroCard label="Open alerts" value={String(summary.open_alerts)} delay={0} />
            <KpiHeroCard
              label="Pending recommendations"
              value={String(summary.pending_recommendations)}
              accent
              delay={0.05}
            />
            <KpiHeroCard label="Open investigations" value={String(summary.open_investigations)} delay={0.1} />
            <KpiHeroCard
              label="Cost management index"
              value={costIdx != null ? Number(costIdx).toFixed(2) : "—"}
              hint="Strategic cost signals"
              delay={0.15}
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-12">
            <GlassPanel className="xl:col-span-7">
              <p className="mb-4 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">
                Business outcomes
              </p>
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="grid grid-cols-2 gap-3">
                  <OutcomeGauge label="Cost" value={outcomes.cost_management_index} color="#22d3ee" delay={0.1} />
                  <OutcomeGauge label="Omni-channel" value={outcomes.omni_channel_experience_index} color="#a78bfa" delay={0.15} />
                  <OutcomeGauge label="Network" value={outcomes.network_performance_index} color="#34d399" delay={0.2} />
                  <OutcomeGauge
                    label="Value-based care"
                    value={outcomes.value_based_care_quality_index}
                    color="#fbbf24"
                    delay={0.25}
                  />
                </div>
                <div className="space-y-5">
                  <OutcomeRadar outcomes={outcomes} />
                  <OutcomeBars outcomes={outcomes} />
                </div>
              </div>
            </GlassPanel>

            <div className="grid gap-6 xl:col-span-5">
              <GlassPanel>
                <p className="mb-3 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">
                  Operational pulse
                </p>
                <OperationalPulse summary={summary} />
              </GlassPanel>
              <GlassPanel>
                <p className="mb-3 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">
                  Recent anomalies
                </p>
                <AnomalyFeed items={summary.recent_anomalies} />
              </GlassPanel>
            </div>
          </div>
        </>
      )}

      {queue && (
        <GlassPanel>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Action queue</p>
              <p className="mt-1 text-[12px] text-cx-fgMuted">
                Top prioritized interventions — width shows relative priority score.
              </p>
            </div>
            <span className="rounded-full border border-cx-accent/30 bg-cx-accent/10 px-3 py-1 font-mono text-[11px] text-cx-accent">
              {(queue.items || []).length} items
            </span>
          </div>
          <ActionQueueVisual items={queue.items} />
        </GlassPanel>
      )}
    </div>
  );
}
