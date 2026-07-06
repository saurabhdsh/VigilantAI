import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { GlassPanel } from "../components/GlassPanel";
import { JsonBlock } from "../components/JsonBlock";
import { LoadingBar } from "../components/LoadingBar";
import { SimpleDataTable } from "../components/SimpleDataTable";
import { api } from "../lib/api";

export function AgentsPage() {
  const [registry, setRegistry] = useState(null);
  const [runs, setRuns] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  async function load() {
    setLoading(true);
    setErr("");
    try {
      const [r, s] = await Promise.all([api("/agents/registry"), api("/agents/runs?limit=30")]);
      setRegistry(r);
      setRuns(s);
    } catch (e) {
      setErr(String(e.message || e));
      setRegistry(null);
      setRuns(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const agentNames = registry?.agents || [];
  const runRows = (runs?.items || []).map((r) => ({
    id: r.id,
    workflow: r.workflow_name,
    status: r.status,
    started: r.started_at ? new Date(r.started_at).toLocaleString() : "—",
    completed: r.completed_at ? new Date(r.completed_at).toLocaleString() : "—",
  }));

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-2xs font-medium uppercase tracking-[0.2em] text-cx-fgDim">Orchestration</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-cx-fg md:text-3xl">
            Agent registry & traces
          </h1>
          <p className="mt-1 text-[13px] text-cx-fgMuted">
            Registered agents and recent workflow runs with trace logs for auditability.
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

      {loading && <LoadingBar label="Loading agent metadata" />}
      {err && (
        <p className="rounded-xl border border-cx-danger/35 bg-cx-danger/10 px-4 py-3 text-[13px] text-cx-danger">
          {err}
        </p>
      )}

      {!loading && !err && (
        <div className="space-y-6">
          <GlassPanel>
            <p className="mb-3 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Registered agents</p>
            {agentNames.length ? (
              <div className="flex flex-wrap gap-2">
                {agentNames.map((name) => (
                  <span
                    key={name}
                    className="rounded-full border border-cx-accent/30 bg-cx-accent/10 px-2.5 py-1 font-mono text-[10px] text-cx-accent"
                  >
                    {name}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-cx-fgDim">No agents registered.</p>
            )}
          </GlassPanel>

          <GlassPanel>
            <p className="mb-3 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Recent runs</p>
            <SimpleDataTable
              columns={[
                { key: "workflow", label: "Workflow" },
                { key: "status", label: "Status" },
                { key: "started", label: "Started" },
                { key: "completed", label: "Completed" },
              ]}
              rows={runRows}
              empty="No agent runs yet — trigger a workflow from the coding workbench or API."
            />
          </GlassPanel>

          <details className="text-[11px] text-cx-fgDim">
            <summary className="cursor-pointer text-cx-accent">Raw API payload (JSON)</summary>
            <div className="mt-2 grid gap-4 lg:grid-cols-2">
              <JsonBlock data={registry} />
              <JsonBlock data={runs} />
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
