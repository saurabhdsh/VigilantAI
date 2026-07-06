import { motion } from "framer-motion";
import clsx from "clsx";
import { NavLink } from "react-router-dom";
import { Activity, NAV_ITEMS } from "../navConfig";

export function NavRail({ expanded, onToggle }) {
  return (
    <motion.aside
      className="relative flex h-full min-h-0 shrink-0 flex-col border-r border-cx-line bg-cx-deep/80 backdrop-blur-2xl"
      initial={false}
      animate={{ width: expanded ? 248 : 76 }}
      transition={{ type: "spring", stiffness: 400, damping: 41, mass: 0.7 }}
    >
      <div
        className="pointer-events-none absolute inset-y-0 right-0 w-px bg-gradient-to-b from-cx-accent/40 via-transparent to-cx-accent2/20"
        aria-hidden
      />

      {/* Brand */}
      <div className="flex h-[3.25rem] shrink-0 items-center border-b border-cx-line px-3">
        <button
          type="button"
          onClick={onToggle}
          className="flex w-full items-center gap-3 rounded-xl p-1.5 text-left transition-colors hover:bg-white/[0.04]"
          aria-label={expanded ? "Collapse navigation" : "Expand navigation"}
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cx-accent/35 bg-cx-panel/60 shadow-glassInset">
            <Activity className="h-5 w-5 text-cx-accent" strokeWidth={1.75} />
          </div>
          {expanded && (
            <motion.div
              className="min-w-0 overflow-hidden"
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="font-display text-base font-semibold tracking-tight text-cx-fg">
                Vigilant AI
              </div>
              <div className="text-2xs uppercase tracking-[0.2em] text-cx-fgDim">
                Provider intelligence
              </div>
            </motion.div>
          )}
        </button>
      </div>

      <nav className="scroll-cx flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto py-3 px-2">
        {NAV_ITEMS.map(({ to, icon: Icon, label, group }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              clsx(
                "group flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition-all duration-200 ease-smooth",
                isActive
                  ? "border border-cx-accent/25 bg-cx-accent/10 text-cx-fg shadow-[inset_3px_0_0_0] shadow-cx-accent/80"
                  : "border border-transparent text-cx-fgDim hover:bg-white/[0.04] hover:text-cx-fgMuted"
              )
            }
          >
            <Icon className="h-6 w-6 shrink-0" strokeWidth={1.75} />
            {expanded && (
              <motion.span
                className="min-w-0 flex-1"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.18 }}
              >
                <span className="block truncate text-[13px] font-medium leading-tight">{label}</span>
                <span className="block truncate text-[11px] text-cx-fgDim">{group}</span>
              </motion.span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="shrink-0 border-t border-cx-line p-2">
        <div
          className={clsx(
            "rounded-xl border border-cx-border bg-cx-panel/40 px-2 py-2 text-2xs uppercase tracking-wider text-cx-fgDim",
            expanded ? "text-left" : "text-center"
          )}
        >
          {expanded ? "TCS Vigilant AI · v0.1" : "v0.1"}
        </div>
      </div>
    </motion.aside>
  );
}
