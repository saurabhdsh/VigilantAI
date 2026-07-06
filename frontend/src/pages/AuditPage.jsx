import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { GlassPanel } from "../components/GlassPanel";
import { JsonBlock } from "../components/JsonBlock";
import { LoadingBar } from "../components/LoadingBar";
import { SimpleDataTable } from "../components/SimpleDataTable";
import { api } from "../lib/api";

export function AuditPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  async function load() {
    setLoading(true);
    setErr("");
    try {
      setData(await api("/audit/records?limit=100"));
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

  const rows = (data?.items || []).map((a) => ({
    id: a.id,
    action: a.action,
    resource_type: a.resource_type,
    resource_id: a.resource_id || "—",
    created_at: a.created_at ? new Date(a.created_at).toLocaleString() : "—",
  }));

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-2xs font-medium uppercase tracking-[0.2em] text-cx-fgDim">Governance</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-cx-fg md:text-3xl">
            Audit trail
          </h1>
          <p className="mt-1 text-[13px] text-cx-fgMuted">Immutable audit records for privileged roles (admin / reviewer).</p>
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

      {loading && <LoadingBar label="Loading audit log" />}
      {err && (
        <p className="rounded-xl border border-cx-danger/35 bg-cx-danger/10 px-4 py-3 text-[13px] text-cx-danger">
          {err}
        </p>
      )}

      {!loading && !err && (
        <div className="space-y-6">
          <GlassPanel className="p-4">
            <p className="text-2xs uppercase tracking-wider text-cx-fgDim">Records</p>
            <p className="mt-1 font-mono text-2xl text-cx-accent">{rows.length}</p>
          </GlassPanel>

          <GlassPanel>
            <p className="mb-3 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Audit log</p>
            <SimpleDataTable
              columns={[
                { key: "created_at", label: "When" },
                { key: "action", label: "Action" },
                { key: "resource_type", label: "Resource" },
                { key: "resource_id", label: "Resource ID" },
              ]}
              rows={rows}
              empty="No audit records yet — actions will appear here as you use HITL, feedback, and mutations."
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
