import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import { useNotify } from "../contexts/NotificationContext";

const TABS = ["Readiness", "Flashcards", "Study Plan", "Mentor", "GitHub", "Resume"];

export default function AiTools() {
  const [tab, setTab] = useState("Readiness");

  return (
    <div className="page-container">
      <header className="page-header">
        <h1>AI Tools</h1>
        <Link to="/dashboard" className="link-muted">
          ← Back to Dashboard
        </Link>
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

      {tab === "Readiness" && <ReadinessPanel />}
      {tab === "Flashcards" && <FlashcardsPanel />}
      {tab === "Study Plan" && <StudyPlanPanel />}
      {tab === "Mentor" && <MentorPanel />}
      {tab === "GitHub" && <GithubPanel />}
      {tab === "Resume" && <ResumeOptimizePanel />}
    </div>
  );
}

// ---------------------------------------------------------------------

function ReadinessPanel() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/career/readiness-score");
      setData(data);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load readiness score");
    } finally {
      setLoading(false);
    }
  };

  if (!data && !loading) {
    return (
      <div className="panel empty-state">
        <div className="empty-icon">🎯</div>
        <h3>Placement Readiness Score</h3>
        <p className="muted">A composite score based on interview volume, quality, breadth, and consistency.</p>
        <button className="primary-btn" onClick={load}>
          Calculate My Score
        </button>
        {error && <div className="error-banner" style={{ marginTop: "1rem" }}>{error}</div>}
      </div>
    );
  }

  if (loading) return <p className="muted">Calculating...</p>;

  return (
    <div className="panel">
      <h2 style={{ fontSize: "2.5rem", margin: 0 }}>{data.readinessScore}/100</h2>
      <p className="badge badge-accent" style={{ display: "inline-block", marginBottom: "1rem" }}>
        {data.band}
      </p>
      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-value">{data.breakdown.volumeScore}</span>
          <span className="muted small">Volume</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{data.breakdown.qualityScore}</span>
          <span className="muted small">Quality</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{data.breakdown.streakScore}</span>
          <span className="muted small">Consistency</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{data.breakdown.breadthScore}</span>
          <span className="muted small">Breadth</span>
        </div>
      </div>
    </div>
  );
}

function FlashcardsPanel() {
  const [role, setRole] = useState("");
  const [cards, setCards] = useState(null);
  const [flipped, setFlipped] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const generate = async (e) => {
    e.preventDefault();
    if (!role.trim()) return;
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/career/flashcards", { role });
      setCards(data.flashcards);
      setFlipped({});
    } catch (err) {
      setError(err.response?.data?.message || "Could not generate flashcards");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <form className="panel" onSubmit={generate} style={{ marginBottom: "1.5rem" }}>
        <label>
          Target Role
          <input
            type="text"
            placeholder="e.g. Backend Engineer"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          />
        </label>
        <button type="submit" className="primary-btn" disabled={loading} style={{ marginTop: "0.75rem" }}>
          {loading ? "Generating..." : "Generate Flashcards"}
        </button>
        {error && <div className="error-banner" style={{ marginTop: "0.75rem" }}>{error}</div>}
      </form>

      {cards && (
        <div className="option-grid">
          {cards.map((c, i) => (
            <div
              key={i}
              className="flashcard"
              onClick={() => setFlipped((f) => ({ ...f, [i]: !f[i] }))}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === "Enter" && setFlipped((f) => ({ ...f, [i]: !f[i] }))}
            >
              {flipped[i] ? (
                <span className="flashcard-back">{c.back}</span>
              ) : (
                <span className="flashcard-front">{c.front}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StudyPlanPanel() {
  const [role, setRole] = useState("");
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const generate = async (e) => {
    e.preventDefault();
    if (!role.trim()) return;
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/career/study-plan", { role });
      setPlan(data);
    } catch (err) {
      setError(err.response?.data?.message || "Could not generate study plan");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <form className="panel" onSubmit={generate} style={{ marginBottom: "1.5rem" }}>
        <label>
          Target Role
          <input
            type="text"
            placeholder="e.g. Frontend Developer"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          />
        </label>
        <button type="submit" className="primary-btn" disabled={loading} style={{ marginTop: "0.75rem" }}>
          {loading ? "Generating..." : "Generate 4-Week Plan"}
        </button>
        {error && <div className="error-banner" style={{ marginTop: "0.75rem" }}>{error}</div>}
      </form>

      {plan && (
        <div className="panel">
          <p className="muted">{plan.roadmapSummary}</p>
          {plan.weeks.map((w) => (
            <div key={w.week} style={{ marginTop: "1rem" }}>
              <h4>Week {w.week}: {w.focus}</h4>
              <ul>
                {w.actionItems.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function MentorPanel() {
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);

  const ask = async (e) => {
    e.preventDefault();
    if (!question.trim()) return;
    const q = question.trim();
    setMessages((m) => [...m, { role: "user", text: q }]);
    setQuestion("");
    setLoading(true);
    try {
      const { data } = await api.post("/mentor/ask", { question: q });
      setMessages((m) => [...m, { role: "mentor", text: data.answer }]);
    } catch (err) {
      setMessages((m) => [...m, { role: "mentor", text: err.response?.data?.message || "Could not reach the mentor." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="panel">
      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", marginBottom: "1rem" }}>
        {messages.length === 0 && (
          <p className="muted">Ask your AI mentor anything about interview prep, career strategy, or specific topics.</p>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`question-bubble ${m.role === "mentor" ? "" : "answer-bubble"}`}>
            <b>{m.role === "mentor" ? "🧑‍🏫 Mentor" : "You"}:</b> {m.text}
          </div>
        ))}
        {loading && <p className="muted small">Mentor is thinking...</p>}
      </div>
      <form onSubmit={ask} style={{ display: "flex", gap: "0.5rem" }}>
        <input
          type="text"
          placeholder="e.g. How do I answer 'tell me about yourself'?"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          style={{ flex: 1 }}
        />
        <button type="submit" className="primary-btn" disabled={loading}>
          Ask
        </button>
      </form>
    </div>
  );
}

function GithubPanel() {
  const [username, setUsername] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const analyze = async (e) => {
    e.preventDefault();
    if (!username.trim()) return;
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/github/analyze", { username: username.trim() });
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.message || "Could not analyze this GitHub profile");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <form className="panel" onSubmit={analyze} style={{ marginBottom: "1.5rem" }}>
        <label>
          GitHub Username
          <input
            type="text"
            placeholder="e.g. torvalds"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>
        <button type="submit" className="primary-btn" disabled={loading} style={{ marginTop: "0.75rem" }}>
          {loading ? "Analyzing..." : "Analyze Profile"}
        </button>
        {error && <div className="error-banner" style={{ marginTop: "0.75rem" }}>{error}</div>}
      </form>

      {result && (
        <div className="panel">
          <h3>{result.profile.name || result.profile.username}</h3>
          <p className="muted">{result.profile.bio}</p>
          <div className="stat-grid">
            <div className="stat-card">
              <span className="stat-value">{result.profile.publicRepos}</span>
              <span className="muted small">Public Repos</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">{result.profile.followers}</span>
              <span className="muted small">Followers</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">{result.totalStars}</span>
              <span className="muted small">Total Stars</span>
            </div>
          </div>
          <p><b>Top Languages:</b> {result.topLanguages.join(", ") || "N/A"}</p>
          <h4>Most Starred Repos</h4>
          <ul>
            {result.mostStarredRepos.map((r) => (
              <li key={r.name}>
                <a href={r.url} target="_blank" rel="noreferrer">{r.name}</a> — ⭐ {r.stars} — {r.description}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function ResumeOptimizePanel() {
  const [targetRole, setTargetRole] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const optimize = async (e) => {
    e.preventDefault();
    if (!targetRole.trim()) return;
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/resume/optimize", { targetRole });
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.message || "Could not optimize your resume");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <form className="panel" onSubmit={optimize} style={{ marginBottom: "1.5rem" }}>
        <label>
          Target Role
          <input
            type="text"
            placeholder="e.g. Data Scientist"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
          />
        </label>
        <p className="muted small">Uses the resume you already uploaded — visit the Resume page first if you haven't.</p>
        <button type="submit" className="primary-btn" disabled={loading} style={{ marginTop: "0.5rem" }}>
          {loading ? "Analyzing..." : "Optimize Resume"}
        </button>
        {error && <div className="error-banner" style={{ marginTop: "0.75rem" }}>{error}</div>}
      </form>

      {result && (
        <div className="panel">
          <p className="muted">{result.overallImpression}</p>
          {result.suggestions.map((s, i) => (
            <div key={i} style={{ marginTop: "1rem" }}>
              <b>Issue:</b> {s.issue}
              <p className="muted">{s.suggestion}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
