import { useEffect, useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { SkeletonList } from "../components/Skeleton";
import { useNotify } from "../contexts/NotificationContext";

export default function Bookmarks() {
  const [bookmarks, setBookmarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [draftNote, setDraftNote] = useState("");
  const notify = useNotify();
  const navigate = useNavigate();

  const load = useCallback(() => {
    setLoading(true);
    api
      .get("/bookmarks")
      .then(({ data }) => setBookmarks(data.bookmarks))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async (id) => {
    const prev = bookmarks;
    setBookmarks((b) => b.filter((x) => x._id !== id));
    try {
      await api.delete(`/bookmarks/${id}`);
      notify("Bookmark removed", { type: "info" });
    } catch {
      setBookmarks(prev); // revert on failure
      notify("Could not remove bookmark", { type: "error" });
    }
  };

  const saveNote = async (id) => {
    try {
      const { data } = await api.patch(`/bookmarks/${id}`, { note: draftNote });
      setBookmarks((b) => b.map((x) => (x._id === id ? data.bookmark : x)));
      setEditingId(null);
      notify("Note saved", { type: "success" });
    } catch {
      notify("Could not save note", { type: "error" });
    }
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <h1>Bookmarked Questions</h1>
        <Link to="/dashboard" className="link-muted">
          ← Back to Dashboard
        </Link>
      </header>

      {loading ? (
        <SkeletonList count={4} />
      ) : bookmarks.length === 0 ? (
        <div className="panel empty-state">
          <div className="empty-icon">⭐</div>
          <h3>No bookmarks yet</h3>
          <p className="muted">
            Star a question during an interview to save it here for later review or retry.
          </p>
          <Link to="/interview/new" className="primary-btn as-link">
            Start an Interview
          </Link>
        </div>
      ) : (
        <div className="interview-list">
          {bookmarks.map((b) => (
            <div className="panel qa-turn" key={b._id}>
              <div className="badge-row" style={{ marginBottom: "0.5rem" }}>
                <span className="badge">{b.role}</span>
                <span className="badge">{b.type}</span>
              </div>
              <div className="question-bubble">{b.questionText}</div>

              {editingId === b._id ? (
                <div style={{ marginTop: "0.75rem" }}>
                  <textarea
                    className="form-textarea"
                    rows={3}
                    value={draftNote}
                    onChange={(e) => setDraftNote(e.target.value)}
                    placeholder="Add a personal note about this question..."
                  />
                  <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.5rem" }}>
                    <button className="primary-btn" onClick={() => saveNote(b._id)}>
                      Save
                    </button>
                    <button className="ghost-btn" onClick={() => setEditingId(null)}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ marginTop: "0.75rem", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <p className="muted small" style={{ flex: 1 }}>
                    {b.note || "No note yet."}
                  </p>
                  <div style={{ display: "flex", gap: "0.5rem", flexShrink: 0 }}>
                    <button
                      className="ghost-btn"
                      onClick={() => {
                        setEditingId(b._id);
                        setDraftNote(b.note || "");
                      }}
                    >
                      {b.note ? "Edit note" : "Add note"}
                    </button>
                    <Link to={`/interview/${b.interview}`} className="ghost-btn as-link">
                      View interview
                    </Link>
                    <button
                      className="ghost-btn"
                      onClick={() =>
                        navigate("/interview/new", {
                          state: { retryTopics: [b.questionText], presetRole: b.role, presetType: b.type },
                        })
                      }
                    >
                      🔁 Retry
                    </button>
                    <button className="ghost-btn" onClick={() => remove(b._id)} aria-label="Remove bookmark">
                      Remove
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
