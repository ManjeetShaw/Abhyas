import { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import api from "../services/api";
import { useNotify } from "../contexts/NotificationContext";
import { SkeletonList } from "../components/Skeleton";

export default function OrgDashboard() {
  const { user, refreshUser } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const notify = useNotify();

  const [orgName, setOrgName] = useState("");
  const [joinCode, setJoinCode] = useState("");

  const loadDashboard = () => {
    setLoading(true);
    api
      .get("/organizations/dashboard")
      .then(({ data }) => setDashboard(data))
      .catch((err) => setError(err.response?.data?.message || "Could not load dashboard"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (user?.organization) loadDashboard();
  }, [user?.organization]);

  const createOrg = async (e) => {
    e.preventDefault();
    if (!orgName.trim()) return;
    try {
      await api.post("/organizations", { name: orgName.trim() });
      notify("Organization created!", { type: "success" });
      await refreshUser?.();
      loadDashboard();
    } catch (err) {
      notify(err.response?.data?.message || "Could not create organization", { type: "error" });
    }
  };

  const joinOrg = async (e) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    try {
      await api.post("/organizations/join", { joinCode: joinCode.trim() });
      notify("Joined organization!", { type: "success" });
      await refreshUser?.();
    } catch (err) {
      notify(err.response?.data?.message || "Invalid join code", { type: "error" });
    }
  };

  if (!user?.organization) {
    return (
      <div className="page-container">
        <header className="page-header">
          <h1>Organization</h1>
        </header>
        <div className="panel" style={{ marginBottom: "1.5rem" }}>
          <h3>Create an Organization</h3>
          <p className="muted">For colleges and training institutes to track their students' interview prep progress.</p>
          <form onSubmit={createOrg} style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
            <input
              type="text"
              placeholder="Organization name"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
            />
            <button type="submit" className="primary-btn">Create</button>
          </form>
        </div>
        <div className="panel">
          <h3>Join an Organization</h3>
          <form onSubmit={joinOrg} style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
            <input
              type="text"
              placeholder="Join code"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
            />
            <button type="submit" className="ghost-btn">Join</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      <header className="page-header">
        <h1>Organization Dashboard</h1>
      </header>

      {loading && <SkeletonList count={4} />}
      {error && <div className="error-banner">{error}</div>}

      {dashboard && (
        <>
          <div className="stat-grid">
            <div className="stat-card"><span className="stat-value">{dashboard.memberCount}</span><span className="muted small">Members</span></div>
            <div className="stat-card"><span className="stat-value">{dashboard.totalInterviews}</span><span className="muted small">Total Interviews</span></div>
            <div className="stat-card"><span className="stat-value">{dashboard.averageScore ?? "N/A"}</span><span className="muted small">Avg Score</span></div>
          </div>

          <div className="panel" style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr><th>Name</th><th>Email</th><th>Interviews</th><th>Avg Score</th><th>Streak</th></tr>
              </thead>
              <tbody>
                {dashboard.members.map((m) => (
                  <tr key={m.userId}>
                    <td>{m.name}</td>
                    <td>{m.email}</td>
                    <td>{m.totalInterviews}</td>
                    <td>{m.averageScore ?? "—"}</td>
                    <td>🔥 {m.streak}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
