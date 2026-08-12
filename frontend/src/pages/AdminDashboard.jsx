import { useEffect, useState, useCallback } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import api from "../services/api";
import { useNotify } from "../contexts/NotificationContext";
import { SkeletonList } from "../components/Skeleton";

const TABS = ["Users", "Analytics", "Feedback", "Feature Flags", "Audit Logs", "Exports"];

export default function AdminDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState("Users");

  // Client-side gate for UX (instant redirect instead of a flash of admin
  // UI); the real enforcement is server-side RBAC on every /api/admin/*
  // route, so this is a convenience, not the security boundary.
  if (user && user.role !== "admin") {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="page-container">
      <header className="page-header">
        <h1>Admin Dashboard</h1>
      </header>

      <div className="tab-bar" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            className={`tab-btn ${tab === t ? "active" : ""}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Users" && <UsersTab />}
      {tab === "Analytics" && <AnalyticsTab />}
      {tab === "Feedback" && <FeedbackTab />}
      {tab === "Feature Flags" && <FeatureFlagsTab />}
      {tab === "Audit Logs" && <AuditLogsTab />}
      {tab === "Exports" && <ExportsTab />}
    </div>
  );
}

function UsersTab() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const notify = useNotify();

  const load = useCallback(() => {
    setLoading(true);
    api
      .get("/admin/users", { params: { search: search || undefined } })
      .then(({ data }) => setUsers(data.users))
      .finally(() => setLoading(false));
  }, [search]);

  useEffect(() => {
    const t = setTimeout(load, 300); // debounce search
    return () => clearTimeout(t);
  }, [load]);

  const setStatus = async (id, status) => {
    try {
      await api.patch(`/admin/users/${id}`, { status });
      notify(`User ${status}`, { type: "success" });
      load();
    } catch (err) {
      notify(err.response?.data?.message || "Could not update user", { type: "error" });
    }
  };

  const setRole = async (id, role) => {
    try {
      await api.patch(`/admin/users/${id}`, { role });
      notify(`Role updated to ${role}`, { type: "success" });
      load();
    } catch (err) {
      notify(err.response?.data?.message || "Could not update user", { type: "error" });
    }
  };

  return (
    <div>
      <input
        type="text"
        placeholder="Search by name or email..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ marginBottom: "1rem", maxWidth: "320px" }}
      />
      {loading ? (
        <SkeletonList count={5} />
      ) : (
        <div className="panel" style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>
                    <select value={u.role} onChange={(e) => setRole(u._id, e.target.value)} className="form-select">
                      <option value="user">user</option>
                      <option value="org_admin">org_admin</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td>
                    <span className={`badge ${u.status === "suspended" ? "badge-danger" : ""}`}>{u.status}</span>
                  </td>
                  <td>
                    {u.status === "active" ? (
                      <button className="ghost-btn" onClick={() => setStatus(u._id, "suspended")}>
                        Suspend
                      </button>
                    ) : (
                      <button className="ghost-btn" onClick={() => setStatus(u._id, "active")}>
                        Reactivate
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {users.length === 0 && <p className="muted" style={{ padding: "1rem" }}>No users found.</p>}
        </div>
      )}
    </div>
  );
}

function AnalyticsTab() {
  const [usage, setUsage] = useState(null);
  const [interviews, setInterviews] = useState(null);

  useEffect(() => {
    api.get("/admin/analytics/usage").then(({ data }) => setUsage(data));
    api.get("/admin/analytics/interviews").then(({ data }) => setInterviews(data));
  }, []);

  if (!usage || !interviews) return <p className="muted">Loading analytics...</p>;

  return (
    <div>
      <h3>Usage</h3>
      <div className="stat-grid">
        <div className="stat-card"><span className="stat-value">{usage.totalUsers}</span><span className="muted small">Total Users</span></div>
        <div className="stat-card"><span className="stat-value">{usage.activeLast7d}</span><span className="muted small">Active (7d)</span></div>
        <div className="stat-card"><span className="stat-value">{usage.activeLast30d}</span><span className="muted small">Active (30d)</span></div>
        <div className="stat-card"><span className="stat-value">{usage.newLast30d}</span><span className="muted small">New (30d)</span></div>
        <div className="stat-card"><span className="stat-value">{usage.suspended}</span><span className="muted small">Suspended</span></div>
      </div>

      <h3>Interviews</h3>
      <div className="stat-grid">
        <div className="stat-card"><span className="stat-value">{interviews.totalInterviews}</span><span className="muted small">Total</span></div>
        <div className="stat-card"><span className="stat-value">{interviews.completedInterviews}</span><span className="muted small">Completed</span></div>
        <div className="stat-card"><span className="stat-value">{interviews.averageScore ?? "N/A"}</span><span className="muted small">Avg Score</span></div>
        <div className="stat-card"><span className="stat-value">{interviews.last30dCount}</span><span className="muted small">Last 30d</span></div>
      </div>
      <div className="panel">
        <h4>By Type</h4>
        <ul>
          {interviews.byType.map((t) => (
            <li key={t.type}>{t.type}: {t.count}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function FeedbackTab() {
  const [feedback, setFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const notify = useNotify();

  const load = () => {
    setLoading(true);
    api.get("/admin/feedback").then(({ data }) => setFeedback(data.feedback)).finally(() => setLoading(false));
  };

  useEffect(load, []);

  const setStatus = async (id, status) => {
    try {
      await api.patch(`/admin/feedback/${id}`, { status });
      notify("Feedback updated", { type: "success" });
      load();
    } catch (err) {
      notify(err.response?.data?.message || "Could not update feedback", { type: "error" });
    }
  };

  if (loading) return <SkeletonList count={4} />;

  return (
    <div className="interview-list">
      {feedback.map((f) => (
        <div className="panel qa-turn" key={f._id}>
          <div className="badge-row" style={{ marginBottom: "0.5rem" }}>
            <span className="badge">{f.category}</span>
            <span className="badge">{f.status}</span>
            {f.rating && <span className="badge">⭐ {f.rating}/5</span>}
          </div>
          <p>{f.message}</p>
          <p className="muted small">From: {f.userId?.name || "Unknown"} ({f.userId?.email})</p>
          <select value={f.status} onChange={(e) => setStatus(f._id, e.target.value)} className="form-select" style={{ maxWidth: "200px" }}>
            <option value="open">open</option>
            <option value="in_review">in_review</option>
            <option value="resolved">resolved</option>
            <option value="wont_fix">wont_fix</option>
          </select>
        </div>
      ))}
      {feedback.length === 0 && <p className="muted">No feedback yet.</p>}
    </div>
  );
}

function FeatureFlagsTab() {
  const [flags, setFlags] = useState([]);
  const [newKey, setNewKey] = useState("");
  const notify = useNotify();

  const load = () => {
    api.get("/admin/feature-flags").then(({ data }) => setFlags(data.flags));
  };
  useEffect(load, []);

  const toggle = async (key, enabled) => {
    try {
      await api.put(`/admin/feature-flags/${key}`, { enabled });
      notify(`Flag "${key}" ${enabled ? "enabled" : "disabled"}`, { type: "success" });
      load();
    } catch (err) {
      notify(err.response?.data?.message || "Could not update flag", { type: "error" });
    }
  };

  const createFlag = async (e) => {
    e.preventDefault();
    if (!newKey.trim()) return;
    await api.put(`/admin/feature-flags/${newKey.trim()}`, { enabled: false });
    setNewKey("");
    load();
  };

  return (
    <div>
      <form onSubmit={createFlag} style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
        <input
          type="text"
          placeholder="new-feature-key"
          value={newKey}
          onChange={(e) => setNewKey(e.target.value)}
        />
        <button type="submit" className="ghost-btn">Create Flag</button>
      </form>
      <div className="panel">
        <table className="data-table">
          <thead>
            <tr><th>Key</th><th>Enabled</th><th>Rollout %</th></tr>
          </thead>
          <tbody>
            {flags.map((f) => (
              <tr key={f.key}>
                <td>{f.key}</td>
                <td>
                  <input type="checkbox" checked={f.enabled} onChange={(e) => toggle(f.key, e.target.checked)} />
                </td>
                <td>{f.rolloutPercent}%</td>
              </tr>
            ))}
          </tbody>
        </table>
        {flags.length === 0 && <p className="muted" style={{ padding: "1rem" }}>No feature flags yet.</p>}
      </div>
    </div>
  );
}

function AuditLogsTab() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/admin/audit-logs").then(({ data }) => setLogs(data.logs)).finally(() => setLoading(false));
  }, []);

  if (loading) return <SkeletonList count={5} />;

  return (
    <div className="panel" style={{ overflowX: "auto" }}>
      <table className="data-table">
        <thead>
          <tr><th>When</th><th>Actor</th><th>Action</th><th>Target</th></tr>
        </thead>
        <tbody>
          {logs.map((l) => (
            <tr key={l._id}>
              <td className="muted small">{new Date(l.createdAt).toLocaleString()}</td>
              <td>{l.actorEmail}</td>
              <td>{l.action}</td>
              <td>{l.targetType} {l.targetId}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {logs.length === 0 && <p className="muted" style={{ padding: "1rem" }}>No audit log entries yet.</p>}
    </div>
  );
}

function ExportsTab() {
  const download = async (path, filename) => {
    const { data } = await api.get(path, { responseType: "blob" });
    const url = URL.createObjectURL(data);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="panel">
      <h4>Export Reports</h4>
      <div style={{ display: "flex", gap: "1rem", marginTop: "1rem" }}>
        <button className="primary-btn" onClick={() => download("/admin/export/users.csv", "users.csv")}>
          ⬇️ Users (CSV)
        </button>
        <button
          className="primary-btn"
          onClick={() => download("/admin/export/platform-report.pdf", "platform-report.pdf")}
        >
          ⬇️ Platform Report (PDF)
        </button>
      </div>
    </div>
  );
}
