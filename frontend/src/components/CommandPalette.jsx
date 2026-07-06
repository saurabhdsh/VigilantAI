import { AnimatePresence, motion } from "framer-motion";
import { Search, X } from "lucide-react";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

const ACTIONS = [
  { label: "Overview", path: "/", hint: "Dashboard" },
  { label: "Coding intensity workbench", path: "/coding", hint: "Detection & investigations" },
  { label: "Coding Intensity Shift Workbench", path: "/coding-intensity-shift", hint: "Year-over-year CPT shift analysis" },
  { label: "Coding analytics (legacy API)", path: "/coding-analytics", hint: "Peer z / intensity proxy only" },
  { label: "Network", path: "/network", hint: "Step 2" },
  { label: "Digital deflection", path: "/digital", hint: "Step 3" },
  { label: "Transformation", path: "/transformation", hint: "Step 4" },
  { label: "Recommendations", path: "/recommendations", hint: "NBA queue" },
  { label: "Agents & traces", path: "/agents", hint: "Orchestration" },
  { label: "Audit log", path: "/audit", hint: "Governance" },
];

export function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-start justify-center pt-[12vh] px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
        >
          <button
            type="button"
            className="absolute inset-0 bg-cx-deep/92 backdrop-blur-md"
            aria-label="Close command palette"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-cx-accent/35 bg-cx-deep/95 shadow-glassInset backdrop-blur-md"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="pointer-events-none absolute inset-0 bg-mesh-radial opacity-90" />
            <div className="relative border-b border-cx-line px-4 py-3">
              <div className="flex items-center gap-3">
                <Search className="h-4 w-4 shrink-0 text-cx-accent" strokeWidth={1.75} />
                <input
                  autoFocus
                  className="min-w-0 flex-1 bg-transparent text-sm text-cx-fg placeholder:text-cx-fgDim focus:outline-none"
                  placeholder="Jump to section…"
                  readOnly
                />
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-cx-border p-1.5 text-cx-fgDim transition-colors hover:border-cx-borderStrong hover:text-cx-fg"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
            </div>
            <ul className="relative max-h-80 overflow-y-auto scroll-cx py-2">
              {ACTIONS.map((a) => (
                <li key={a.path}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm text-cx-fg transition-colors hover:bg-white/[0.04]"
                    onClick={() => {
                      navigate(a.path);
                      onClose();
                    }}
                  >
                    <span>{a.label}</span>
                    <span className="font-mono text-2xs uppercase tracking-wider text-cx-fgDim">
                      {a.hint}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="relative border-t border-cx-line px-4 py-2 font-mono text-2xs text-cx-fgDim">
              Esc to close · Navigation shortcuts
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
