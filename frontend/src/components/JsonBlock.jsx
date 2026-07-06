export function JsonBlock({ data, className = "" }) {
  const text = typeof data === "string" ? data : JSON.stringify(data, null, 2);
  return (
    <pre
      className={`scroll-cx max-h-[min(70vh,520px)] overflow-auto rounded-xl border border-cx-border bg-cx-deep/90 p-4 font-mono text-[10px] leading-relaxed text-cx-fgMuted ${className}`}
    >
      {text}
    </pre>
  );
}
