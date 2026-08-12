import { useState } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import ErrorBoundary from "../components/ErrorBoundary";
import useKeyboardShortcuts from "../hooks/useKeyboardShortcuts";
import { useNotify } from "../contexts/NotificationContext";
import "./AppLayout.css";

export default function AppLayout() {
  const { user, loading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const notify = useNotify();
  const location = useLocation();

  // Global keyboard shortcuts (skipped automatically while typing in a
  // field — see useKeyboardShortcuts). "?" shows a quick reminder of what's
  // available since there's no dedicated shortcuts modal yet.
  useKeyboardShortcuts(
    {
      n: () => navigate("/interview/new"),
      d: () => navigate("/dashboard"),
      h: () => navigate("/interviews"),
      "?": () => notify("Shortcuts: n = new interview, d = dashboard, h = history", { duration: 5000 }),
    },
    { enabled: Boolean(user) }
  );

  if (loading) return <div className="center-screen">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="app-shell">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="app-shell-main">
        <Topbar onMenuClick={() => setSidebarOpen(true)} />
        <main id="main-content" className="app-shell-content fade-in" tabIndex={-1}>
          <ErrorBoundary key={location.pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
