import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import api from "../services/api";

export default function PublicProfile() {
  const { slug } = useParams();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/public/${slug}`)
      .then(({ data }) => setProfile(data))
      .catch((err) => setError(err.response?.data?.message || "Profile not found"))
      .finally(() => setLoading(false));
  }, [slug]);

  return (
    <div className="center-screen" style={{ flexDirection: "column", padding: "2rem" }}>
      {loading && <p className="muted">Loading profile...</p>}
      {error && (
        <div className="panel empty-state">
          <div className="empty-icon">🔍</div>
          <h3>{error}</h3>
          <Link to="/" className="link-muted">← Back to Abhyas</Link>
        </div>
      )}
      {profile && (
        <div className="panel" style={{ maxWidth: "480px", width: "100%" }}>
          <h1>{profile.name}</h1>
          {profile.targetRole && <p className="badge badge-accent">{profile.targetRole}</p>}
          <div className="stat-grid" style={{ marginTop: "1rem" }}>
            <div className="stat-card">
              <span className="stat-value">{profile.totalInterviews}</span>
              <span className="muted small">Interviews Completed</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">{profile.averageScore ?? "N/A"}</span>
              <span className="muted small">Average Score</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">{profile.longestStreak}</span>
              <span className="muted small">Longest Streak</span>
            </div>
          </div>
          {profile.badges?.length > 0 && (
            <div style={{ marginTop: "1rem" }}>
              <h4>Badges</h4>
              <div className="badge-row">
                {profile.badges.map((b) => (
                  <span className="badge" key={b}>🏆 {b}</span>
                ))}
              </div>
            </div>
          )}
          <p className="muted small" style={{ marginTop: "1.5rem" }}>
            Member since {new Date(profile.memberSince).toLocaleDateString()} · Verified via Abhyas
          </p>
        </div>
      )}
    </div>
  );
}
