import { Wifi } from "lucide-react";

export function StatusStrip({ apiOk = true }) {
  return (
    <footer className="relative flex h-9 shrink-0 items-center justify-between border-t border-cx-line bg-cx-deep/85 px-4 text-2xs backdrop-blur-xl">
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-white/[0.06] to-transparent" />
      <div className="flex items-center gap-2 text-cx-fg">
        <Wifi
          className={apiOk ? "h-3.5 w-3.5 text-cx-success" : "h-3.5 w-3.5 text-cx-warn"}
          strokeWidth={1.75}
        />
        <span>API</span>
        <span className="text-cx-fgDim">{apiOk ? "Connected" : "Check backend"}</span>
      </div>
      <div className="hidden text-cx-fgDim sm:block">Evidence-grounded analytics · HITL enabled</div>
      <div className="font-mono text-cx-fgDim">v0.1.0</div>
    </footer>
  );
}
