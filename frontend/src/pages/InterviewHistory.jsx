import { useCallback, useEffect, useMemo, useRef, useState, memo } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import { SkeletonList } from "../components/Skeleton";
import useInfiniteScroll from "../hooks/useInfiniteScroll";

const PAGE_SIZE = 10;

const InterviewCard = memo(function InterviewCard({ interview }) {
  return (
    <Link to={`/interview/${interview._id}`} className="interview-card">
      <div>
        <h4>{interview.role}</h4>
        <div className="badge-row">
          <span className="badge">{interview.type}</span>
          <span className="badge">{interview.difficulty}</span>
        </div>
      </div>
      <div className="interview-card-right">
        {interview.score != null ? (
          <span className="score-pill">{interview.score}/100</span>
        ) : (
          <span className="badge badge-accent">{interview.status}</span>
        )}
        <span className="muted small">{new Date(interview.createdAt).toLocaleDateString()}</span>
      </div>
    </Link>
  );
});

export default function InterviewHistory() {
  const [interviews, setInterviews] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const requestedPages = useRef(new Set());

  const loadPage = useCallback(async (pageNum) => {
    if (requestedPages.current.has(pageNum)) return;
    requestedPages.current.add(pageNum);

    pageNum === 1 ? setLoading(true) : setLoadingMore(true);
    try {
      const { data } = await api.get("/interview", { params: { page: pageNum, limit: PAGE_SIZE } });
      setInterviews((prev) => (pageNum === 1 ? data.interviews : [...prev, ...data.interviews]));
      setHasMore(Boolean(data.pagination?.hasMore));
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    loadPage(1);
  }, [loadPage]);

  const loadMore = useCallback(() => {
    if (loadingMore || !hasMore) return;
    const next = page + 1;
    setPage(next);
    loadPage(next);
  }, [loadPage, loadingMore, hasMore, page]);

  const sentinelRef = useInfiniteScroll({ onIntersect: loadMore, enabled: hasMore && !loading });

  // Avoid recomputing the rendered list on every unrelated re-render
  // (e.g. loadingMore toggling) — only when the actual data changes.
  const items = useMemo(
    () => interviews.map((i) => <InterviewCard key={i._id} interview={i} />),
    [interviews]
  );

  return (
    <div className="page-container">
      <header className="page-header">
        <h1>Interview History</h1>
        <Link to="/dashboard" className="link-muted">
          ← Back to Dashboard
        </Link>
      </header>

      {loading ? (
        <SkeletonList count={6} />
      ) : interviews.length === 0 ? (
        <div className="panel empty-state">
          <div className="empty-icon">🗂️</div>
          <h3>No interviews yet</h3>
          <p className="muted">Start your first mock interview to see it show up here.</p>
          <Link to="/interview/new" className="primary-btn as-link">
            Start an Interview
          </Link>
        </div>
      ) : (
        <>
          <div className="interview-list">{items}</div>
          {hasMore && (
            <div ref={sentinelRef} className="muted small" style={{ textAlign: "center", padding: "1rem" }}>
              {loadingMore ? "Loading more…" : ""}
            </div>
          )}
        </>
      )}
    </div>
  );
}
