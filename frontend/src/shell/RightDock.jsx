import { motion, AnimatePresence } from "framer-motion";
import { Sparkles } from "lucide-react";

export function RightDock({ open, children, title = "Assistant", subtitle = "Evidence-grounded copilot" }) {
  return (
    <AnimatePresence mode="wait">
      {open && (
        <motion.aside
          key="dock"
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 16 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="relative flex h-full w-[min(100vw,360px)] shrink-0 flex-col border-l border-cx-line bg-cx-deep/90 shadow-dock backdrop-blur-2xl"
        >
          <div className="shrink-0 border-b border-cx-line px-4 py-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-cx-accent2" strokeWidth={1.75} />
              <div>
                <p className="text-2xs font-medium uppercase tracking-[0.18em] text-cx-fgDim">{subtitle}</p>
                <p className="font-display text-sm font-semibold text-cx-fg">{title}</p>
              </div>
            </div>
          </div>
          <div className="scroll-cx min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
