import { useState } from "react";
import api from "../services/api";
import { useNotify } from "../contexts/NotificationContext";

const FAQS = [
  {
    q: "How does Abhyas generate interview questions?",
    a: "Once you upload a resume, Abhyas reads it and generates an opening question tailored to your real projects and experience. Each answer you give shapes the next follow-up question, just like a real interview.",
  },
  {
    q: "What's the difference between interviewer personalities?",
    a: "Senior Engineer is calm and mentor-like, Friendly HR is warm and culture-focused, Strict FAANG Interviewer is rigorous and terse, and Startup Founder is fast-paced and pragmatic. Each shifts the tone of questions and feedback.",
  },
  {
    q: "How is my answer scored?",
    a: "Every answer is scored on four dimensions — clarity, technical accuracy, completeness, and confidence — each out of 10. Your overall interview score is an average across all questions, shown out of 100.",
  },
  {
    q: "What is the Coding Round?",
    a: "For Technical interviews, you can enable a Coding Round to get a real code editor instead of a text box, with a language switcher for JavaScript, Python, Java, and C++. Your code is evaluated for correctness and efficiency.",
  },
  {
    q: "How does the ATS Resume Score work?",
    a: "Paste in a job description on the ATS Score page, and Abhyas compares it against your uploaded resume — returning a match score, missing keywords, and suggestions to improve your resume for that specific role.",
  },
  {
    q: "Is my resume data private?",
    a: "Your resume and interview data are tied to your account only and are not shared with other users.",
  },
];

export default function Help() {
  return (
    <div className="page-container">
      <header className="page-header">
        <h1>Help</h1>
      </header>

      <div className="panel">
        {FAQS.map((item) => (
          <div key={item.q} className="faq-item">
            <h3>{item.q}</h3>
            <p className="muted">{item.a}</p>
          </div>
        ))}
      </div>

      <FeedbackForm />
    </div>
  );
}

function FeedbackForm() {
  const [category, setCategory] = useState("general");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const notify = useNotify();

  const submit = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSubmitting(true);
    try {
      await api.post("/feedback", { category, message: message.trim(), rating: rating || undefined });
      notify("Thanks for the feedback!", { type: "success" });
      setMessage("");
      setRating(0);
    } catch (err) {
      notify(err.response?.data?.message || "Could not submit feedback", { type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="panel" onSubmit={submit} style={{ marginTop: "1.5rem" }}>
      <h3>Send Feedback</h3>
      <label>
        Category
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="form-select">
          <option value="general">General</option>
          <option value="bug">Bug Report</option>
          <option value="feature_request">Feature Request</option>
          <option value="interview_quality">Interview Quality</option>
        </select>
      </label>
      <label style={{ marginTop: "0.75rem", display: "block" }}>
        Message
        <textarea
          className="form-textarea"
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="What's on your mind?"
          style={{ width: "100%" }}
        />
      </label>
      <div style={{ margin: "0.75rem 0" }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setRating(n)}
            aria-label={`Rate ${n} out of 5`}
            style={{ background: "none", border: "none", fontSize: "1.3rem", cursor: "pointer" }}
          >
            {n <= rating ? "⭐" : "☆"}
          </button>
        ))}
      </div>
      <button type="submit" className="primary-btn" disabled={submitting}>
        {submitting ? "Sending..." : "Submit Feedback"}
      </button>
    </form>
  );
}
