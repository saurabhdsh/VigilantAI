import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { GlassPanel } from "../components/GlassPanel";
import { JsonBlock } from "../components/JsonBlock";
import { LoadingBar } from "../components/LoadingBar";
import {
  AiInterventionPanel,
  BenchmarkGapsTable,
  ContractContextCard,
  CostUtilizationPanel,
  CrossStepLinks,
  InNetworkGauge,
  MonthlyTrendChart,
  NetworkKpiCard,
  NetworkRecommendations,
  OperationalDrilldown,
  PeerComparisonBars,
  PerformanceIndexBadge,
  SiteOfCareDonut,
  TargetChip,
} from "../components/network/NetworkVisuals";
import { api } from "../lib/api";

const WINDOW_OPTIONS = [30, 90, 180, 365];

export function NetworkPage() {
  const { providerId } = useOutletContext();
  const [data, setData] = useState(null);
  const [interventions, setInterventions] = useState(null);
  const [llmProviders, setLlmProviders] = useState([]);
  const [windowDays, setWindowDays] = useState(90);
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [err, setErr] = useState("");

  const loadInterventions = useCallback(async (pid, days) => {
    setAiLoading(true);
    try {
      const res = await api(`/analytics/network/interventions/${pid.trim()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ window_days: days }),
      });
      setInterventions(res);
    } catch {
      setInterventions(null);
    } finally {
      setAiLoading(false);
    }
  }, []);

  async function load() {
    if (!providerId?.trim()) {
      setErr("Select a provider in the top bar to load network analytics.");
      setData(null);
      setInterventions(null);
      return;
    }
    setLoading(true);
    setErr("");
    try {
      const [summary, providers] = await Promise.all([
        api(`/analytics/network/summary/${providerId.trim()}?window_days=${windowDays}`),
        api("/copilot/providers").catch(() => ({ providers: [] })),
      ]);
      setData(summary);
      setLlmProviders(providers?.providers || []);
      await loadInterventions(providerId, windowDays);
    } catch (e) {
      setErr(String(e.message || e));
      setData(null);
      setInterventions(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (providerId?.trim()) load();
  }, [providerId, windowDays]);

  const peer = data?.peer_comparison;
  const opShare = data?.site_of_care_mix?.OP ?? 0;

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-2xs font-medium uppercase tracking-[0.2em] text-cx-fgDim">Step 2</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-cx-fg md:text-3xl">
            Network comparison & management
          </h1>
          <p className="mt-1 max-w-3xl text-[13px] text-cx-fgMuted">
            In-network mix, peer comparison, cost steerage, contract context, operational drill-down, and AI interventions.
          </p>
          <div className="mt-3">
            <CrossStepLinks />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <label className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-cx-fgDim">
            Window
            <select
              value={windowDays}
              onChange={(e) => setWindowDays(Number(e.target.value))}
              className="rounded-lg border border-cx-border bg-cx-deep/60 px-2 py-1.5 text-[11px] text-cx-fg"
            >
              {WINDOW_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d}d
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => load()}
            disabled={!providerId?.trim() || loading}
            className="inline-flex items-center gap-2 rounded-xl border border-cx-border bg-white/[0.03] px-4 py-2 text-2xs font-medium uppercase tracking-wider text-cx-fgMuted hover:border-cx-borderStrong hover:text-cx-fg disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
            Refresh
          </button>
        </div>
      </header>

      {!providerId?.trim() && (
        <p className="rounded-xl border border-amber-500/25 bg-amber-500/[0.08] px-4 py-3 text-[13px] text-amber-100/90">
          Select a <strong className="text-amber-50">provider</strong> in the top bar to load this view.
        </p>
      )}

      {loading && <LoadingBar label="Loading network analytics" />}
      {err && (
        <p className="rounded-xl border border-cx-danger/35 bg-cx-danger/10 px-4 py-3 text-[13px] text-cx-danger">{err}</p>
      )}

      {data && (
        <div className="space-y-6">
          {/* 1. Executive snapshot */}
          <div className="flex flex-wrap items-center gap-2">
            <PerformanceIndexBadge value={data.network_performance_index} />
            <TargetChip target={data.in_network_target_pct} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <NetworkKpiCard
              label="In-network utilization"
              value={`${(data.in_network_pct * 100).toFixed(1)}%`}
              sub={`Gap ${data.in_network_gap_pct != null ? `${data.in_network_gap_pct > 0 ? "+" : ""}${Number(data.in_network_gap_pct).toFixed(1)}%` : "—"} vs target`}
              tone={data.in_network_pct >= (data.in_network_target_pct ?? 0.92) ? "good" : "warn"}
              delay={0}
            />
            <NetworkKpiCard
              label="IP / OP ratio"
              value={data.ip_op_ratio != null ? Number(data.ip_op_ratio).toFixed(2) : "—"}
              sub={`${data.claim_count ?? 0} claims in window`}
              delay={0.05}
            />
            <NetworkKpiCard
              label="Steerage opportunity"
              value={`$${Number(data.steerage?.estimated_steerage_usd || 0).toLocaleString()}`}
              sub="Estimated from OON exposure & gap"
              tone="accent"
              delay={0.1}
            />
            <NetworkKpiCard
              label="Peer cohort"
              value={String(peer?.peer_cohort?.count ?? 0)}
              sub={
                peer?.peer_cohort?.in_network_percentile != null
                  ? `In-network percentile ${peer.peer_cohort.in_network_percentile}`
                  : "Specialty + region peers"
              }
              delay={0.15}
            />
          </div>

          {/* 2–3. Comparison visuals + peer comparison */}
          <div className="grid gap-6 xl:grid-cols-12">
            <GlassPanel className="xl:col-span-5">
              <p className="mb-4 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Utilization gauge</p>
              <InNetworkGauge
                value={data.in_network_pct}
                target={data.in_network_target_pct}
                gapPct={data.in_network_gap_pct}
              />
            </GlassPanel>
            <GlassPanel className="xl:col-span-7">
              <p className="mb-4 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Site of care mix</p>
              <SiteOfCareDonut mix={data.site_of_care_mix} source={data.site_of_care_mix_source} />
            </GlassPanel>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <GlassPanel>
              <p className="mb-3 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Peer comparison</p>
              <PeerComparisonBars
                peerComparison={peer}
                providerInn={data.in_network_pct}
                providerOp={opShare}
              />
            </GlassPanel>
            <GlassPanel>
              <p className="mb-3 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Trends</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <MonthlyTrendChart series={data.trends?.monthly_in_network} label="In-network % over time" />
                <MonthlyTrendChart series={data.trends?.monthly_site_of_care} label="OP share proxy" />
              </div>
            </GlassPanel>
          </div>

          {/* 5–6. Cost + contract */}
          <div className="grid gap-6 lg:grid-cols-2">
            <GlassPanel>
              <p className="mb-3 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Cost & utilization</p>
              <CostUtilizationPanel cost={data.cost_metrics} steerage={data.steerage} />
            </GlassPanel>
            <GlassPanel>
              <p className="mb-3 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Network & contract</p>
              <ContractContextCard context={data.contract_context} />
              <div className="mt-4">
                <BenchmarkGapsTable benchmarks={data.benchmarks} />
              </div>
            </GlassPanel>
          </div>

          {/* 7. Operational drill-down */}
          <GlassPanel>
            <p className="mb-3 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Operational drill-down</p>
            <OperationalDrilldown operational={data.operational} />
          </GlassPanel>

          {/* 4. Management actions */}
          <GlassPanel>
            <p className="mb-3 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Network management queue</p>
            <NetworkRecommendations items={data.recommendations} />
          </GlassPanel>

          {/* 8. AI interventions */}
          <GlassPanel>
            <AiInterventionPanel
              interventions={interventions}
              loading={aiLoading}
              llmProviders={llmProviders}
              onRefresh={() => providerId?.trim() && loadInterventions(providerId, windowDays)}
            />
          </GlassPanel>

          <details className="text-[11px] text-cx-fgDim">
            <summary className="cursor-pointer text-cx-accent">Raw API payload (JSON)</summary>
            <div className="mt-2">
              <JsonBlock data={data} />
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
