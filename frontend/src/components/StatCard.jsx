import { GlassPanel } from "./GlassPanel";

export function StatCard({ label, value, hint, accent }) {
  return (
    <GlassPanel padding="p-4">
      <p className="text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">{label}</p>
      <p
        className={`mt-1 font-display text-2xl font-semibold tracking-tight ${accent ? "text-cx-accent" : "text-cx-fg"}`}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-[11px] text-cx-fgDim">{hint}</p>}
    </GlassPanel>
  );
}
