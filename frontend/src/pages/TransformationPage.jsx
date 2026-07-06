import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { GlassPanel } from "../components/GlassPanel";
import { JsonBlock } from "../components/JsonBlock";
import { LoadingBar } from "../components/LoadingBar";
import { SimpleDataTable } from "../components/SimpleDataTable";
import { api } from "../lib/api";

export function TransformationPage() {
  const [data, setData] = useState(null);
  const [playbooks, setPlaybooks] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  async function load() {
    setLoading(true);
    setErr("");
    try {
      const [c, p] = await Promise.all([
        api("/analytics/transformation/clusters?k=4"),
        api("/analytics/transformation/playbooks"),
      ]);
      setData(c);
      setPlaybooks(p);
    } catch (e) {
      setErr(String(e.message || e));
      setData(null);
      setPlaybooks(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const clusterRows = (data?.entity_ids || []).map((id, idx) => ({
    id,
    entity_id: id,
    cluster: data?.labels?.[idx] ?? "—",
    outlier: data?.outlier_scores?.[idx] != null ? Number(data.outlier_scores[idx]).toFixed(3) : "—",
  }));

  const playbookRows = (playbooks?.items || []).map((p) => ({
    id: p.id,
    title: p.title,
    narrative: p.narrative || "—",
  }));

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-2xs font-medium uppercase tracking-[0.2em] text-cx-fgDim">Step 4</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-cx-fg md:text-3xl">
            Transformation & innovation
          </h1>
          <p className="mt-1 max-w-3xl text-[13px] text-cx-fgMuted">
            Provider clustering, outlier scores, and strategic playbooks from the recommendation service.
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

      {loading && <LoadingBar label="Loading transformation analytics" />}
      {err && (
        <p className="rounded-xl border border-cx-danger/35 bg-cx-danger/10 px-4 py-3 text-[13px] text-cx-danger">
          {err}
        </p>
      )}

      {!loading && !err && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <GlassPanel className="p-4">
              <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Entities clustered</p>
              <p className="mt-1 font-mono text-xl text-cx-accent">{data?.n ?? clusterRows.length}</p>
            </GlassPanel>
            <GlassPanel className="p-4">
              <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Clusters (k)</p>
              <p className="mt-1 font-mono text-xl text-cx-fg">
                {data?.labels?.length ? new Set(data.labels).size : "—"}
              </p>
            </GlassPanel>
            <GlassPanel className="p-4">
              <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Playbooks</p>
              <p className="mt-1 font-mono text-xl text-cx-fg">{playbookRows.length}</p>
            </GlassPanel>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <GlassPanel>
              <p className="mb-3 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Clusters / outliers</p>
              {data?.message ? (
                <p className="text-[12px] text-cx-fgMuted">{data.message}</p>
              ) : (
                <SimpleDataTable
                  columns={[
                    { key: "entity_id", label: "Entity" },
                    { key: "cluster", label: "Cluster" },
                    { key: "outlier", label: "Outlier score" },
                  ]}
                  rows={clusterRows}
                  empty="Insufficient feature snapshots for clustering."
                />
              )}
            </GlassPanel>
            <GlassPanel>
              <p className="mb-3 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Playbooks</p>
              <SimpleDataTable
                columns={[
                  { key: "title", label: "Title" },
                  {
                    key: "narrative",
                    label: "Summary",
                    render: (row) => (
                      <span className="line-clamp-2 max-w-[18rem]" title={row.narrative}>
                        {row.narrative}
                      </span>
                    ),
                  },
                ]}
                rows={playbookRows}
                empty="No transformation playbooks seeded yet."
              />
            </GlassPanel>
          </div>

          <details className="text-[11px] text-cx-fgDim">
            <summary className="cursor-pointer text-cx-accent">Raw API payload (JSON)</summary>
            <div className="mt-2 grid gap-4 lg:grid-cols-2">
              <JsonBlock data={data} />
              <JsonBlock data={playbooks} />
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
