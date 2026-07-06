import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { GlassPanel } from "../components/GlassPanel";
import { JsonBlock } from "../components/JsonBlock";
import { LoadingBar } from "../components/LoadingBar";
import { SimpleDataTable } from "../components/SimpleDataTable";
import { api } from "../lib/api";

export function DigitalPage() {
  const { providerId } = useOutletContext();
  const [data, setData] = useState(null);
  const [features, setFeatures] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  async function load() {
    if (!providerId?.trim()) {
      setErr("Select a provider in the top bar to load digital analytics.");
      setData(null);
      setFeatures(null);
      return;
    }
    setLoading(true);
    setErr("");
    try {
      const [p, f] = await Promise.all([
        api(`/analytics/digital/profile/${providerId.trim()}`),
        api("/analytics/digital/features"),
      ]);
      setData(p);
      setFeatures(f);
    } catch (e) {
      setErr(String(e.message || e));
      setData(null);
      setFeatures(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (providerId?.trim()) load();
  }, [providerId]);

  const featureRows = (features?.items || []).map((f) => ({
    id: f.key || f.name,
    key: f.key || "—",
    name: f.name || "—",
    channel: f.channel || "—",
  }));

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-2xs font-medium uppercase tracking-[0.2em] text-cx-fgDim">Step 3</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-cx-fg md:text-3xl">
            Digital deflection
          </h1>
          <p className="mt-1 max-w-3xl text-[13px] text-cx-fgMuted">
            Manual vs digital channel mix, friction score, and portal/API adoption proxies.
          </p>
        </div>
        <button
          type="button"
          onClick={() => load()}
          disabled={!providerId?.trim() || loading}
          className="inline-flex items-center gap-2 rounded-xl border border-cx-border bg-white/[0.03] px-4 py-2 text-2xs font-medium uppercase tracking-wider text-cx-fgMuted hover:border-cx-borderStrong hover:text-cx-fg disabled:opacity-50"
        >
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
          Refresh
        </button>
      </header>

      {!providerId?.trim() && (
        <p className="rounded-xl border border-amber-500/25 bg-amber-500/[0.08] px-4 py-3 text-[13px] text-amber-100/90">
          Select a <strong className="text-amber-50">provider</strong> in the top bar to load this view.
        </p>
      )}

      {loading && <LoadingBar label="Loading digital profile" />}
      {err && (
        <p className="rounded-xl border border-cx-danger/35 bg-cx-danger/10 px-4 py-3 text-[13px] text-cx-danger">{err}</p>
      )}

      {data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <GlassPanel className="p-4">
              <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Digital propensity</p>
              <p className="mt-1 font-mono text-xl text-cx-accent">
                {data.digital_propensity != null ? Number(data.digital_propensity).toFixed(2) : "—"}
              </p>
            </GlassPanel>
            <GlassPanel className="p-4">
              <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Digital contacts</p>
              <p className="mt-1 font-mono text-xl text-cx-fg">{data.digital_contacts ?? "—"}</p>
            </GlassPanel>
            <GlassPanel className="p-4">
              <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Manual contacts</p>
              <p className="mt-1 font-mono text-xl text-cx-fg">{data.manual_contacts ?? "—"}</p>
            </GlassPanel>
            <GlassPanel className="p-4">
              <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Friction score</p>
              <p className="mt-1 font-mono text-xl text-cx-fg">
                {data.friction_score != null ? Number(data.friction_score).toFixed(2) : "—"}
              </p>
            </GlassPanel>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <GlassPanel className="p-4">
              <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Portal sessions</p>
              <p className="mt-1 font-mono text-lg text-cx-fg">{data.portal_sessions ?? "—"}</p>
            </GlassPanel>
            <GlassPanel className="p-4">
              <p className="text-2xs uppercase tracking-wider text-cx-fgDim">API calls</p>
              <p className="mt-1 font-mono text-lg text-cx-fg">{data.api_calls ?? "—"}</p>
            </GlassPanel>
            <GlassPanel className="p-4">
              <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Support cases</p>
              <p className="mt-1 font-mono text-lg text-cx-fg">{data.support_cases ?? "—"}</p>
            </GlassPanel>
          </div>

          <GlassPanel>
            <p className="mb-3 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Digital feature catalog</p>
            <SimpleDataTable
              columns={[
                { key: "key", label: "Key" },
                { key: "name", label: "Feature" },
                { key: "channel", label: "Channel" },
              ]}
              rows={featureRows}
              empty="No digital features in catalog."
            />
          </GlassPanel>

          <details className="text-[11px] text-cx-fgDim">
            <summary className="cursor-pointer text-cx-accent">Raw API payload (JSON)</summary>
            <div className="mt-2 grid gap-4 lg:grid-cols-2">
              <JsonBlock data={data} />
              <JsonBlock data={features} />
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
