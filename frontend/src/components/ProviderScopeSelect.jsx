import { useEffect, useRef, useState } from "react";
import { ChevronDown, KeyRound, List } from "lucide-react";
import { api } from "../lib/api";

/**
 * Loads providers from the API and lets the user pick by name (UUID applies app-wide via parent state).
 * Optionally enter a raw UUID for integrations / edge cases.
 */
export function ProviderScopeSelect({ providerId, onProviderIdChange, variant = "default" }) {
  const toolbar = variant === "toolbar";
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState("");
  const [manual, setManual] = useState(false);
  const defaultApplied = useRef(false);

  /** Prefer seeded demo anchor (Sarah Chen) when present so coding-intensity charts have 12 monthly claims. */
  function pickDefaultProviderId(list) {
    if (!list.length) return "";
    const sarah = list.find((p) => /sarah chen/i.test(p.name || ""));
    return sarah?.id ?? list[0].id;
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadErr("");
      try {
        const data = await api("/providers");
        if (!cancelled) setItems(data.items || []);
      } catch (e) {
        if (!cancelled) {
          setItems([]);
          setLoadErr(String(e.message || e));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /** First visit with no saved provider: default to Sarah Chen when seeded, else first row. */
  useEffect(() => {
    if (loading || defaultApplied.current || !items.length) return;
    defaultApplied.current = true;
    if (!providerId?.trim()) {
      onProviderIdChange(pickDefaultProviderId(items));
    }
  }, [loading, items, providerId, onProviderIdChange]);

  const known = items.some((p) => p.id === providerId);

  return (
    <div
      className={
        toolbar
          ? "flex w-full min-w-0 items-center gap-1.5"
          : "flex w-full min-w-0 flex-col gap-1.5 sm:max-w-[min(100vw-12rem,22rem)] sm:flex-row sm:items-center sm:gap-2"
      }
    >
      {!toolbar && (
        <span className="shrink-0 text-2xs font-medium uppercase tracking-wider text-cx-fgDim">Provider</span>
      )}

      {manual ? (
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <input
            type="text"
            value={providerId}
            onChange={(e) => onProviderIdChange(e.target.value)}
            placeholder="Paste provider UUID"
            title="Internal provider id from directory or integrations"
            className="min-w-0 flex-1 rounded-xl border border-cx-border bg-cx-panel/50 px-2.5 py-1.5 font-mono text-[11px] text-cx-fg placeholder:text-cx-fgDim/60 focus:border-cx-accent/40 focus:outline-none focus:ring-1 focus:ring-cx-accent/30"
          />
          <button
            type="button"
            onClick={() => setManual(false)}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-cx-border bg-white/[0.04] px-2 py-1 text-2xs text-cx-accent transition-colors hover:border-cx-borderStrong"
          >
            <List className="h-3 w-3" strokeWidth={1.75} />
            List
          </button>
        </div>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <select
              value={providerId}
              onChange={(e) => onProviderIdChange(e.target.value)}
              disabled={loading}
              aria-label="Provider scope"
              className={`w-full appearance-none rounded-xl border border-cx-border bg-cx-panel/50 py-1.5 pl-2.5 pr-8 text-[12px] text-cx-fg focus:border-cx-accent/40 focus:outline-none focus:ring-1 focus:ring-cx-accent/30 disabled:opacity-60 ${toolbar ? "min-h-[2.25rem]" : ""}`}
              title="Choose provider — applies to coding, network, digital, and coding intelligence"
            >
              <option value="">
                {loading ? "Loading providers…" : "— Select provider —"}
              </option>
              {providerId && !known && !loading ? (
                <option value={providerId}>Saved ID (not in current list)</option>
              ) : null}
              {items.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · NPI {p.npi}
                  {p.region_code ? ` · ${p.region_code}` : ""}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-cx-fgDim"
              strokeWidth={1.75}
            />
          </div>
          <button
            type="button"
            onClick={() => setManual(true)}
            className="shrink-0 rounded-lg border border-cx-border bg-white/[0.03] p-1.5 text-cx-fgDim transition-colors hover:border-cx-borderStrong hover:text-cx-fgMuted"
            title="Enter UUID manually"
          >
            <KeyRound className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {loadErr && !manual && (
        <p className="text-[10px] leading-tight text-cx-danger sm:sr-only" title={loadErr}>
          Directory unavailable — use key icon to paste UUID
        </p>
      )}
    </div>
  );
}
