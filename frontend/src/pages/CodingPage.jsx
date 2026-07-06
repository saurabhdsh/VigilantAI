import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Code2, Download } from "lucide-react";
import { GlassPanel } from "../components/GlassPanel";
import { JsonBlock } from "../components/JsonBlock";
import { LoadingBar } from "../components/LoadingBar";
import { api } from "../lib/api";

export function CodingPage() {
  const { providerId } = useOutletContext();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  async function load() {
    if (!providerId?.trim()) {
      setErr("Set a provider UUID in the top bar.");
      setData(null);
      return;
    }
    setLoading(true);
    setErr("");
    try {
      const c = await api(`/analytics/coding/intensity/${providerId.trim()}`);
      setData(c);
    } catch (e) {
      setErr(String(e.message || e));
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (providerId?.trim()) load();
  }, [providerId]);

  return (
    <div className="space-y-8">
      <header>
        <p className="text-2xs font-medium uppercase tracking-[0.2em] text-cx-fgDim">Step 1</p>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-cx-fg md:text-3xl">
          Coding intensity & peer variance
        </h1>
        <p className="mt-1 max-w-3xl text-[13px] text-cx-fgMuted">
          Intensity proxy, peer z-score, reimbursement trend — deterministic analytics; explanations tie to evidence
          artifacts in the API.
        </p>
      </header>

      {loading && <LoadingBar label="Loading coding analytics" />}
      {err && (
        <p className="rounded-xl border border-cx-warn/35 bg-cx-warn/10 px-4 py-3 text-[13px] text-cx-warn">{err}</p>
      )}

      {data && (
        <div className="grid gap-6 lg:grid-cols-3">
          <GlassPanel className="lg:col-span-1">
            <div className="mb-4 flex items-center gap-2 text-cx-accent">
              <Code2 className="h-5 w-5" strokeWidth={1.75} />
              <span className="text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Key metrics</span>
            </div>
            <dl className="space-y-3 text-[13px]">
              <div className="flex justify-between gap-4 border-b border-cx-line pb-2">
                <dt className="text-cx-fgDim">Peer z-score</dt>
                <dd className="font-mono text-cx-fg">{data.peer_z_score?.toFixed?.(4) ?? data.peer_z_score}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-cx-line pb-2">
                <dt className="text-cx-fgDim">Intensity proxy</dt>
                <dd className="font-mono text-cx-fg">{data.intensity_proxy}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-cx-fgDim">Peer sample</dt>
                <dd className="font-mono text-cx-fgMuted">{data.peer_sample_size}</dd>
              </div>
            </dl>
          </GlassPanel>
          <GlassPanel className="lg:col-span-2">
            <p className="mb-3 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Raw payload</p>
            <JsonBlock data={data} />
          </GlassPanel>
        </div>
      )}

      <button
        type="button"
        onClick={() => load()}
        className="inline-flex items-center gap-2 rounded-xl border border-cx-border bg-white/[0.03] px-4 py-2 text-[13px] text-cx-fgMuted transition-colors hover:border-cx-borderStrong"
      >
        <Download className="h-4 w-4" strokeWidth={1.75} />
        Reload
      </button>
    </div>
  );
}
