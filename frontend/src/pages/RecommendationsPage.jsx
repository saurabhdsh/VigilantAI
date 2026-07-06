import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { GlassPanel } from "../components/GlassPanel";
import { JsonBlock } from "../components/JsonBlock";
import { LoadingBar } from "../components/LoadingBar";
import { SimpleDataTable } from "../components/SimpleDataTable";
import { api } from "../lib/api";

export function RecommendationsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  async function load() {
    setLoading(true);
    setErr("");
    try {
      setData(await api("/recommendations?limit=100"));
    } catch (e) {
      setErr(String(e.message || e));
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const rows = (data?.items || []).map((r) => ({
    id: r.id,
    title: r.title,
    rec_type: r.rec_type,
    priority_score: r.priority_score != null ? Number(r.priority_score).toFixed(2) : "—",
    urgency: r.urgency || "—",
    status: r.status || "—",
    impact: r.estimated_impact_usd ? `$${r.estimated_impact_usd}` : "—",
    review: r.human_review_required ? "Yes" : "No",
  }));

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-2xs font-medium uppercase tracking-[0.2em] text-cx-fgDim">Decisioning</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-cx-fg md:text-3xl">
            Recommendations & next-best actions
          </h1>
          <p className="mt-1 text-[13px] text-cx-fgMuted">
            Evidence IDs, confidence, urgency, and human-review flags from the governed engine.
          </p>
        </div>
        <button
          type="button"
          onClick={() => load()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-cx-border bg-white/[0.03] px-4 py-2 text-2xs font-medium uppercase tracking-wider text-cx-fgMuted hover:border-cx-borderStrong hover:text-cx-fg disabled:opacity-50"
        >
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
          Refresh
        </button>
      </header>

      {loading && <LoadingBar label="Loading recommendations" />}
      {err && (
        <p className="rounded-xl border border-cx-danger/35 bg-cx-danger/10 px-4 py-3 text-[13px] text-cx-danger">
          {err}
        </p>
      )}

      {!loading && !err && (
        <div className="space-y-6">
          <GlassPanel className="p-4">
            <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Queue depth</p>
            <p className="mt-1 font-mono text-2xl text-cx-accent">{rows.length}</p>
          </GlassPanel>

          <GlassPanel>
            <p className="mb-3 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Recommendations</p>
            <SimpleDataTable
              columns={[
                { key: "title", label: "Title" },
                { key: "rec_type", label: "Type" },
                { key: "priority_score", label: "Priority" },
                { key: "urgency", label: "Urgency" },
                { key: "status", label: "Status" },
                { key: "impact", label: "Est. impact" },
                { key: "review", label: "HITL" },
              ]}
              rows={rows}
              empty="No recommendations in queue."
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
