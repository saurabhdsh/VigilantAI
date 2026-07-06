import {
  Bell,
  Focus,
  LogOut,
  PanelRight,
  Search,
  PanelLeftClose,
  PanelLeft,
} from "lucide-react";
import clsx from "clsx";
import { useNavigate } from "react-router-dom";
import { ProviderScopeSelect } from "../components/ProviderScopeSelect";

const TITLES = {
  "/": "Overview",
  "/coding": "Coding intensity workbench",
  "/coding-intensity-shift": "Coding Intensity Shift Workbench",
  "/coding-analytics": "Coding analytics (legacy)",
  "/network": "Network comparison",
  "/digital": "Digital deflection",
  "/transformation": "Transformation",
  "/recommendations": "Recommendations",
  "/agents": "Agents & traces",
  "/audit": "Audit log",
};

export function TopBar({
  navExpanded,
  onNavToggle,
  breadcrumb,
  envLabel = "development",
  onCommandPalette,
  dockOpen,
  onDockToggle,
  focusMode,
  onFocusToggle,
  providerId,
  onProviderIdChange,
  onMobileMenu,
}) {
  const navigate = useNavigate();
  const title = TITLES[breadcrumb] || "Vigilant AI";

  function logout() {
    localStorage.removeItem("token");
    navigate("/login", { replace: true });
  }

  return (
    <header className="relative flex min-h-[3.25rem] shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-cx-line bg-cx-deep/75 px-4 py-2 backdrop-blur-2xl md:h-[3.25rem] md:min-h-0 md:py-0">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/[0.07] to-transparent" />

      <button
        type="button"
        onClick={onNavToggle}
        className="hidden shrink-0 items-center gap-2 rounded-xl border border-cx-border bg-white/[0.03] px-2.5 py-1.5 text-2xs font-medium uppercase tracking-wider text-cx-fgDim transition-colors hover:border-cx-borderStrong hover:bg-white/[0.05] hover:text-cx-fgMuted lg:flex"
        title="Collapse / expand navigation"
      >
        {navExpanded ? (
          <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
        ) : (
          <PanelLeft className="h-4 w-4" strokeWidth={1.75} />
        )}
        <span className="max-w-[8rem] truncate">{navExpanded ? "Collapse" : "Expand"}</span>
      </button>

      <button
        type="button"
        onClick={onMobileMenu || onNavToggle}
        className="flex shrink-0 rounded-xl border border-cx-border p-2 text-cx-fgDim md:hidden"
        aria-label="Open navigation menu"
      >
        <PanelLeft className="h-5 w-5" strokeWidth={1.75} />
      </button>

      <div className="flex min-w-0 shrink-0 items-center gap-2">
        <span className="inline-flex items-center gap-2 rounded-full border border-cx-border bg-cx-panel/50 px-2.5 py-1 font-mono text-[11px] text-cx-accent">
          {title}
        </span>
        <span className="text-cx-fgDim">/</span>
        <span className="hidden truncate text-[13px] text-cx-fgMuted sm:inline">{envLabel}</span>
      </div>

      {/* Search + provider scope — shared center cluster (md+) */}
      <div className="order-last flex w-full min-w-0 flex-[1_1_100%] flex-col gap-2 md:order-none md:mx-2 md:flex md:max-w-3xl md:flex-1 md:flex-row md:items-stretch md:gap-3 lg:max-w-4xl">
        <div className="min-w-0 flex-1 md:max-w-none">
          <button
            type="button"
            onClick={onCommandPalette}
            className="flex h-full min-h-[2.25rem] w-full items-center gap-3 rounded-full border border-cx-border bg-cx-panel/50 py-2 pl-3 pr-3 text-left shadow-innerSoft transition-colors hover:border-cx-borderStrong hover:bg-cx-panel/70"
          >
            <Search className="h-4 w-4 shrink-0 text-cx-accent" strokeWidth={1.75} />
            <span className="min-w-0 flex-1 truncate text-[13px] text-cx-fgDim">
              Search platform, jump to views…
            </span>
            <kbd className="hidden shrink-0 rounded border border-cx-border bg-cx-deep/80 px-1.5 py-0.5 font-mono text-2xs text-cx-fgDim sm:inline-block">
              ⌘K
            </kbd>
          </button>
        </div>
        <div className="min-w-0 flex-1 md:max-w-[min(100%,20rem)] lg:max-w-[22rem]">
          <ProviderScopeSelect
            providerId={providerId}
            onProviderIdChange={onProviderIdChange}
            variant="toolbar"
          />
        </div>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
        <IconButton label="Notifications" icon={Bell} />
        <IconButton
          label="Focus mode"
          icon={Focus}
          active={focusMode}
          onClick={onFocusToggle}
        />
        <IconButton
          label="Toggle assistant dock"
          icon={PanelRight}
          active={dockOpen}
          onClick={onDockToggle}
        />
        <IconButton label="Sign out" icon={LogOut} onClick={logout} />
      </div>
    </header>
  );
}

function IconButton({ label, icon: Icon, onClick, active }) {
  return (
    <button
      type="button"
      title={label}
      onClick={onClick || undefined}
      className={clsx(
        "rounded-xl border p-2 transition-colors",
        active
          ? "border-cx-accent/40 bg-cx-accent/10 text-cx-accent"
          : "border-cx-border bg-white/[0.03] text-cx-fgDim hover:border-cx-accent/25 hover:text-cx-fgMuted"
      )}
    >
      <Icon className="h-4 w-4" strokeWidth={1.75} />
    </button>
  );
}
