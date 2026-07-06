import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { getToken } from "./lib/api";
import { AppShell } from "./shell/AppShell";
import { AgentsPage } from "./pages/AgentsPage";
import { AuditPage } from "./pages/AuditPage";
import { CodingPage } from "./pages/CodingPage";
import { CodingIntelligencePage } from "./pages/CodingIntelligencePage";
import { CodingIntensityShiftWorkbenchPage } from "./pages/CodingIntensityShiftWorkbenchPage";
import { DigitalPage } from "./pages/DigitalPage";
import { LoginPage } from "./pages/LoginPage";
import { NetworkPage } from "./pages/NetworkPage";
import { OverviewPage } from "./pages/OverviewPage";
import { RecommendationsPage } from "./pages/RecommendationsPage";
import { TransformationPage } from "./pages/TransformationPage";

function ProtectedApp() {
  if (!getToken()) {
    return <Navigate to="/login" replace />;
  }
  return <AppShell />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<ProtectedApp />}>
          <Route index element={<OverviewPage />} />
          <Route path="coding" element={<CodingIntelligencePage />} />
          <Route path="coding-intensity-shift" element={<CodingIntensityShiftWorkbenchPage />} />
          <Route path="coding-intelligence" element={<Navigate to="/coding" replace />} />
          <Route path="coding-analytics" element={<CodingPage />} />
          <Route path="network" element={<NetworkPage />} />
          <Route path="digital" element={<DigitalPage />} />
          <Route path="transformation" element={<TransformationPage />} />
          <Route path="recommendations" element={<RecommendationsPage />} />
          <Route path="agents" element={<AgentsPage />} />
          <Route path="audit" element={<AuditPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
