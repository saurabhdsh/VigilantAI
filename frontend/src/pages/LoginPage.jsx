import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Activity, Loader2 } from "lucide-react";
import { GlassPanel } from "../components/GlassPanel";
import { api, getToken } from "../lib/api";

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@example.com");
  const [password, setPassword] = useState("ChangeMe!Vigilant1");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  if (getToken()) {
    return <Navigate to="/" replace />;
  }

  async function onSubmit(e) {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      const t = await api("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem("token", String(t.access_token).trim());
      navigate("/", { replace: true });
    } catch (ex) {
      setErr(String(ex.message || ex));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-full flex-col items-center justify-center bg-cx-void bg-mesh-radial p-6">
      <a
        href="/"
        className="absolute left-5 top-5 z-10 sm:left-8 sm:top-8"
        aria-label="TCS"
      >
        <img
          src="/TCS-logo-white.svg"
          alt="TCS"
          className="h-auto w-44 sm:w-52 md:w-60"
        />
      </a>
      <div className="pointer-events-none absolute inset-0 bg-grid-faint bg-[length:56px_56px] opacity-40" />
      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-cx-accent/40 bg-cx-panel/60 shadow-glassInset">
            <Activity className="h-8 w-8 text-cx-accent" strokeWidth={1.75} />
          </div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-cx-fg">TCS Vigilant AI</h1>
          <p className="mt-1 text-2xs uppercase tracking-[0.2em] text-cx-fgDim">
            Provider behavior tracking & insights
          </p>
        </div>

        <GlassPanel variant="hero" className="p-6">
          <p className="mb-6 text-[13px] text-cx-fgMuted">
            Sign in to access governed analytics, agent traces, and recommendations.
          </p>
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">
                Email
              </label>
              <input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-cx-border bg-cx-deep/60 px-3 py-2.5 text-[13px] text-cx-fg shadow-innerSoft focus:border-cx-accent/35 focus:outline-none focus:ring-1 focus:ring-cx-accent/30"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">
                Password
              </label>
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-cx-border bg-cx-deep/60 px-3 py-2.5 text-[13px] text-cx-fg shadow-innerSoft focus:border-cx-accent/35 focus:outline-none focus:ring-1 focus:ring-cx-accent/30"
              />
            </div>
            {err && (
              <p className="rounded-lg border border-cx-danger/35 bg-cx-danger/10 px-3 py-2 text-[12px] text-cx-danger">
                {err}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-cx-accent/40 bg-cx-accent/20 py-3 text-sm font-semibold text-cx-accent transition-colors hover:bg-cx-accent/30 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Sign in
            </button>
          </form>
        </GlassPanel>
      </div>
    </div>
  );
}
