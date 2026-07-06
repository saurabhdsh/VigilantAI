import { AnimatePresence, motion } from "framer-motion";
import clsx from "clsx";
import { X } from "lucide-react";
import { NavLink } from "react-router-dom";
import { NAV_ITEMS } from "../navConfig";

export function MobileNav({ open, onClose }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-40 md:hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button
            type="button"
            className="absolute inset-0 bg-cx-void/80 backdrop-blur-sm"
            onClick={onClose}
            aria-label="Close menu"
          />
          <motion.nav
            className="absolute inset-y-0 left-0 flex w-[min(100vw,280px)] flex-col border-r border-cx-line bg-cx-deep/95 shadow-dock backdrop-blur-2xl"
            initial={{ x: -32, opacity: 0.9 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -32, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 38 }}
          >
            <div className="flex h-[3.25rem] items-center justify-between border-b border-cx-line px-4">
              <span className="font-display text-sm font-semibold text-cx-fg">Vigilant AI</span>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-cx-border p-2 text-cx-fgDim"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
            <div className="scroll-cx flex flex-1 flex-col gap-0.5 overflow-y-auto p-3">
              {NAV_ITEMS.map(({ to, icon: Icon, label, group }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === "/"}
                  onClick={onClose}
                  className={({ isActive }) =>
                    clsx(
                      "flex flex-col rounded-xl px-3 py-2.5 transition-colors",
                      isActive
                        ? "border border-cx-accent/25 bg-cx-accent/10 text-cx-fg"
                        : "text-cx-fgDim hover:bg-white/[0.04]"
                    )
                  }
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-5 w-5 shrink-0" strokeWidth={1.75} />
                    <span className="text-[13px] font-medium">{label}</span>
                  </span>
                  <span className="pl-8 text-[11px] text-cx-fgDim">{group}</span>
                </NavLink>
              ))}
            </div>
          </motion.nav>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
