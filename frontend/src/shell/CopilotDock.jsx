import { useEffect, useState } from "react";
import { Loader2, Send, Sparkles, BookOpen } from "lucide-react";
import { GlassPanel } from "../components/GlassPanel";
import { JsonBlock } from "../components/JsonBlock";
import { api } from "../lib/api";
import { CopilotAnswerBody } from "../lib/copilotAnswer.jsx";

export function CopilotDock({ providerId = "" }) {
  const [q, setQ] = useState(
    "Summarize why a provider might be flagged for coding intensity, using only data in context.",
  );
  const [out, setOut] = useState(null);
  const [loading, setLoading] = useState(false);
  const [providers, setProviders] = useState([]);
  const [llmProvider, setLlmProvider] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api("/copilot/providers");
        if (cancelled) return;
        const list = Array.isArray(data?.providers) ? data.providers : [];
        setProviders(list);
        setLlmProvider(data?.default_provider || list[0]?.id || "");
      } catch {
        if (!cancelled) {
          setProviders([]);
          setLlmProvider("");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function ask() {
    setLoading(true);
    setOut(null);
    try {
      const body = { question: q };
      if (providerId?.trim()) {
        body.provider_id = providerId.trim();
      }
      if (llmProvider) {
        body.llm_provider = llmProvider;
      }
      const data = await api("/copilot/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      setOut(data);
    } catch (e) {
      setOut({ error: String(e.message || e) });
    } finally {
      setLoading(false);
    }
  }

  const llm = out?.trace?.llm;
  const providerLabel = out?.trace?.provider;
  const modelLabel = out?.trace?.model;

  return (
    <div className="flex flex-col gap-4">
      {providerId?.trim() ? (
        <div className="rounded-xl border border-cx-accent/25 bg-cx-accent/10 px-3 py-2 text-[11px] leading-snug text-cx-fgMuted">
          <span className="font-medium text-cx-accent">Provider scope:</span> requests include the selected directory
          provider so recommendations are filtered when possible.
        </div>
      ) : (
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.08] px-3 py-2 text-[11px] text-amber-100/90">
          Select a <strong className="text-amber-50">provider</strong> in the top bar for provider-scoped evidence in
          answers.
        </div>
      )}

      <GlassPanel className="p-4">
        {providers.length > 0 ? (
          <div className="mb-3">
            <label className="mb-2 block text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">
              LLM provider
            </label>
            <select
              value={llmProvider}
              onChange={(e) => setLlmProvider(e.target.value)}
              className="w-full rounded-xl border border-cx-border bg-cx-deep/50 px-3 py-2 text-[13px] text-cx-fg focus:border-cx-accent/35 focus:outline-none focus:ring-1 focus:ring-cx-accent/25"
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <label className="mb-2 block text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">
          Question
        </label>
        <textarea
          value={q}
          onChange={(e) => setQ(e.target.value)}
          rows={4}
          className="w-full resize-none rounded-xl border border-cx-border bg-cx-deep/50 px-3 py-2.5 text-[13px] text-cx-fg placeholder:text-cx-fgDim/50 shadow-innerSoft focus:border-cx-accent/35 focus:outline-none focus:ring-1 focus:ring-cx-accent/25"
        />
        <button
          type="button"
          onClick={() => ask()}
          disabled={loading || !q.trim()}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-cx-accent/35 bg-cx-accent/15 py-2.5 text-sm font-medium text-cx-accent transition-colors hover:bg-cx-accent/25 disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
          ) : (
            <Send className="h-4 w-4" strokeWidth={1.75} />
          )}
          Ask assistant
        </button>
      </GlassPanel>

      {out && (
        <div className="space-y-3">
          {out.error ? (
            <p className="rounded-lg border border-cx-danger/35 bg-cx-danger/10 px-3 py-2 text-[12px] text-cx-danger">
              {out.error}
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                    llm
                      ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-100"
                      : "border-white/15 bg-white/[0.06] text-cx-fgDim"
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  {llm ? `LLM: ${providerLabel || "connected"}` : "Template (no provider configured)"}
                </span>
                {modelLabel ? (
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-cx-fgDim">
                    {modelLabel}
                  </span>
                ) : null}
              </div>

              {out.answer && (
                <div>
                  <p className="mb-2 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">Answer</p>
                  <div className="rounded-xl border border-cx-border/80 bg-gradient-to-br from-cx-panel/90 to-cx-deep/40 p-3 shadow-inner shadow-black/20">
                    <CopilotAnswerBody text={out.answer} />
                  </div>
                </div>
              )}

              {Array.isArray(out.citations) && out.citations.length > 0 ? (
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">
                    <BookOpen className="h-3.5 w-3.5 text-cx-accent2" strokeWidth={1.75} />
                    Citations
                  </p>
                  <ul className="space-y-1.5">
                    {out.citations.map((c) => (
                      <li
                        key={c.id}
                        className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-2 text-[11px] leading-snug text-cx-fgMuted"
                      >
                        <span className="font-medium text-cx-fg">{c.title}</span>
                        <span className="text-cx-fgDim"> · v{c.version}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <details className="text-[11px] text-cx-fgDim">
                <summary className="cursor-pointer text-cx-accent">Technical trace (JSON)</summary>
                <div className="mt-2">
                  <JsonBlock data={out} />
                </div>
              </details>
            </>
          )}
        </div>
      )}
    </div>
  );
}
