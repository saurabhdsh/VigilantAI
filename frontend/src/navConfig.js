import {
  Activity,
  Bot,
  LayoutDashboard,
  Layers,
  ListChecks,
  Network,
  Shield,
  Sparkles,
  MonitorSmartphone,
} from "lucide-react";

export const NAV_ITEMS = [
  { to: "/", icon: LayoutDashboard, label: "Overview", group: "Platform" },
  { to: "/coding", icon: Layers, label: "Coding intensity workbench", group: "Step 1" },
  { to: "/coding-intensity-shift", icon: Activity, label: "Coding Intensity Shift Workbench", group: "Step 1" },
  { to: "/network", icon: Network, label: "Network", group: "Step 2" },
  { to: "/digital", icon: MonitorSmartphone, label: "Digital", group: "Step 3" },
  { to: "/transformation", icon: Sparkles, label: "Transformation", group: "Step 4" },
  { to: "/recommendations", icon: ListChecks, label: "Recommendations", group: "Actions" },
  { to: "/agents", icon: Bot, label: "Agents", group: "Intelligence" },
  { to: "/audit", icon: Shield, label: "Audit", group: "Governance" },
];

export { Activity };
