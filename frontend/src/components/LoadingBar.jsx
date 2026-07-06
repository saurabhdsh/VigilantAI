/** Inline thin progress — ui.md pattern */
export function LoadingBar({ label }) {
  return (
    <div className="w-full">
      {label && (
        <p className="mb-1.5 text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">{label}</p>
      )}
      <div className="h-1.5 w-full overflow-hidden rounded-full border border-cx-border bg-cx-deep/80">
        <div className="h-full w-1/3 animate-pulse rounded-full bg-gradient-to-r from-cx-accent to-cx-accent2" />
      </div>
    </div>
  );
}
