import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { CommandPalette } from "../components/CommandPalette";
import { CopilotDock } from "./CopilotDock";
import { MobileNav } from "./MobileNav";
import { NavRail } from "./NavRail";
import { RightDock } from "./RightDock";
import { StatusStrip } from "./StatusStrip";
import { TopBar } from "./TopBar";

const STORAGE_NAV = "vigilant_nav_expanded";
const STORAGE_DOCK = "vigilant_dock_open";
const STORAGE_PROVIDER = "vigilant_provider_id";

export function AppShell() {
  const location = useLocation();
  const [navExpanded, setNavExpanded] = useState(() => localStorage.getItem(STORAGE_NAV) !== "0");
  const [dockOpen, setDockOpen] = useState(() => localStorage.getItem(STORAGE_DOCK) !== "0");
  const [focusMode, setFocusMode] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [providerId, setProviderId] = useState(() => localStorage.getItem(STORAGE_PROVIDER) || "");
  const [apiOk, setApiOk] = useState(true);

  useEffect(() => {
    localStorage.setItem(STORAGE_NAV, navExpanded ? "1" : "0");
  }, [navExpanded]);

  useEffect(() => {
    localStorage.setItem(STORAGE_DOCK, dockOpen ? "1" : "0");
  }, [dockOpen]);

  useEffect(() => {
    localStorage.setItem(STORAGE_PROVIDER, providerId);
  }, [providerId]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setCommandOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_BASE || ""}/health`)
      .then((r) => setApiOk(r.ok))
      .catch(() => setApiOk(false));
  }, []);

  const shell = (
    <div className="flex h-full min-h-0 flex-col bg-cx-void bg-mesh-radial">
      <div className="flex min-h-0 flex-1">
        {!focusMode && (
          <div className="hidden md:block">
            <NavRail
              expanded={navExpanded}
              onToggle={() => setNavExpanded((v) => !v)}
            />
          </div>
        )}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {!focusMode && (
            <TopBar
              navExpanded={navExpanded}
              onNavToggle={() => setNavExpanded((v) => !v)}
              breadcrumb={location.pathname}
              onCommandPalette={() => setCommandOpen(true)}
              dockOpen={dockOpen}
              onDockToggle={() => setDockOpen((v) => !v)}
              focusMode={focusMode}
              onFocusToggle={() => setFocusMode((v) => !v)}
              providerId={providerId}
              onProviderIdChange={setProviderId}
              onMobileMenu={() => setMobileNavOpen(true)}
            />
          )}

          {focusMode && (
            <button
              type="button"
              onClick={() => setFocusMode(false)}
              className="shrink-0 border-b border-cx-line bg-cx-deep/80 px-4 py-2 text-left text-2xs uppercase tracking-wider text-cx-accent"
            >
              Exit focus mode
            </button>
          )}

          <div className="relative flex min-h-0 flex-1">
            <main className="scroll-cx relative min-h-0 min-w-0 flex-1 overflow-y-auto bg-grid-faint bg-[length:56px_56px]">
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.02] to-transparent" />
              <div className="relative p-4 md:p-6 lg:p-8">
                <Outlet context={{ providerId, setProviderId }} />
              </div>
            </main>

            {!focusMode && (
              <RightDock open={dockOpen}>
                <CopilotDock providerId={providerId} />
              </RightDock>
            )}
          </div>
        </div>
      </div>

      {!focusMode && <StatusStrip apiOk={apiOk} />}
      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
      <MobileNav open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
    </div>
  );

  return shell;
}
