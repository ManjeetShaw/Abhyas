const Interview = require("../models/Interview");
const Resume = require("../models/Resume");
const { generateFlashcards, generateStudyPlan, optimizeResume, askMentor } = require("../services/aiService");
const { aiQueue } = require("../utils/aiQueue");
const { cached } = require("../utils/cache");

const CACHE_TTL = Number(process.env.CACHE_TTL_SECONDS) || 60;

/**
 * Shared helper: pull a user's completed interviews and derive the same
 * "weak areas" signal the stats endpoint uses, but without truncating to
 * the top 3 — used as input to AI-generated study content.
 */
async function getWeakAreasForUser(userId) {
  const interviews = await Interview.find({ userId, status: "completed", score: { $ne: null } }).lean();
  const counts = {};
  interviews.forEach((i) => (i.weakAreas || []).forEach((area) => (counts[area] = (counts[area] || 0) + 1)));
  const weakAreas = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([area]) => area);
  const averageScore = interviews.length
    ? Math.round(interviews.reduce((sum, i) => sum + i.score, 0) / interviews.length)
    : null;
  return { weakAreas, averageScore, totalInterviews: interviews.length, interviews };
}

// @route GET /api/career/weak-topics
// Full weak-topic breakdown (unlike stats/summary, which truncates to the
// top 3 for a dashboard widget) — every distinct weak area and how often
// it's shown up, most frequent first.
const getWeakTopics = async (req, res) => {
  try {
    const { weakAreas, interviews } = await getWeakAreasForUser(req.user.id);
    const counts = {};
    interviews.forEach((i) => (i.weakAreas || []).forEach((area) => (counts[area] = (counts[area] || 0) + 1)));
    const breakdown = weakAreas.map((area) => ({ area, occurrences: counts[area] }));
    res.status(200).json({ weakTopics: breakdown });
  } catch (err) {
    res.status(500).json({ message: "Could not compute weak topics", error: err.message });
  }
};

// @route GET /api/career/readiness-score
// A deterministic (non-AI) composite score — fast, free, and always
// available even if the AI provider is down. Combines volume, recency,
// consistency (streak), and quality (average score) into one 0-100 figure.
const getReadinessScore = async (req, res) => {
  try {
    const { averageScore, totalInterviews, interviews } = await getWeakAreasForUser(req.user.id);
    const user = req.user;

    const volumeScore = Math.min(100, totalInterviews * 8); // caps out around 12-13 interviews
    const qualityScore = averageScore ?? 0;
    const streakScore = Math.min(100, (user.gamification?.streak || 0) * 12);

    // Breadth: how many of the 4 standard interview types they've practiced.
    const typesPracticed = new Set(interviews.map((i) => i.type)).size;
    const breadthScore = Math.min(100, (typesPracticed / 4) * 100);

    const readinessScore = Math.round(
      volumeScore * 0.25 + qualityScore * 0.4 + streakScore * 0.15 + breadthScore * 0.2
    );

    let band = "Getting Started";
    if (readinessScore >= 80) band = "Placement Ready";
    else if (readinessScore >= 60) band = "Nearly There";
    else if (readinessScore >= 35) band = "Building Momentum";

    res.status(200).json({
      readinessScore,
      band,
      breakdown: { volumeScore, qualityScore, streakScore, breadthScore },
    });
  } catch (err) {
    res.status(500).json({ message: "Could not compute readiness score", error: err.message });
  }
};

// @route POST /api/career/flashcards
// body: { role, topics? } — defaults to the user's own weak areas if
// topics aren't provided.
const flashcards = async (req, res) => {
  try {
    const { role } = req.body;
    if (!role) return res.status(400).json({ message: "Role is required" });

    const { weakAreas } = await getWeakAreasForUser(req.user.id);
    const topics = req.body.topics?.length ? req.body.topics : weakAreas.length ? weakAreas : [role];

    const cacheKey = `flashcards:${req.user.id}:${role}:${topics.slice(0, 5).join(",")}`;
    const result = await cached(cacheKey, 300, () => aiQueue.enqueue(() => generateFlashcards({ topics, role })));

    res.status(200).json({ flashcards: result });
  } catch (err) {
    res.status(500).json({ message: "Could not generate flashcards", error: err.message });
  }
};

// @route POST /api/career/study-plan
// body: { role }
const studyPlan = async (req, res) => {
  try {
    const { role } = req.body;
    if (!role) return res.status(400).json({ message: "Role is required" });

    const { weakAreas, averageScore, totalInterviews } = await getWeakAreasForUser(req.user.id);
    const cacheKey = `studyplan:${req.user.id}:${role}`;
    const result = await cached(cacheKey, 300, () =>
      aiQueue.enqueue(() => generateStudyPlan({ role, weakAreas, averageScore, totalInterviews }))
    );

    res.status(200).json(result);
  } catch (err) {
    res.status(500).json({ message: "Could not generate study plan", error: err.message });
  }
};

// @route POST /api/mentor/ask
// body: { question }
const mentorAsk = async (req, res) => {
  try {
    const { question } = req.body;
    if (!question || !question.trim()) {
      return res.status(400).json({ message: "Question is required" });
    }

    const { averageScore, totalInterviews, weakAreas } = await getWeakAreasForUser(req.user.id);
    const context =
      totalInterviews > 0
        ? `They've completed ${totalInterviews} mock interviews, average score ${averageScore}/100, weak areas: ${
            weakAreas.slice(0, 3).join(", ") || "none notable"
          }.`
        : "They haven't completed any mock interviews yet.";

    const answer = await aiQueue.enqueue(() => askMentor({ question: question.trim(), context }));
    res.status(200).json({ answer });
  } catch (err) {
    res.status(500).json({ message: "Could not reach AI mentor", error: err.message });
  }
};

// @route POST /api/resume/optimize
// body: { targetRole }
const optimizeResumeHandler = async (req, res) => {
  try {
    const { targetRole } = req.body;
    if (!targetRole) return res.status(400).json({ message: "targetRole is required" });

    const resume = await Resume.findOne({ userId: req.user.id });
    if (!resume) return res.status(404).json({ message: "No resume on file — upload one first" });

    const result = await aiQueue.enqueue(() =>
      optimizeResume({ resumeText: resume.extractedText, targetRole })
    );
    res.status(200).json(result);
  } catch (err) {
    res.status(500).json({ message: "Could not optimize resume", error: err.message });
  }
};

// @route POST /api/career/github-analysis
// body: { username }
// Uses GitHub's public REST API (no auth required for public profiles) —
// no scraping, no ToS concerns. LinkedIn has no equivalent public API and
// scraping it violates LinkedIn's terms of service, so we intentionally
// don't offer a LinkedIn-URL analyzer; see docs for the pasted-text
// alternative exposed via the AI mentor endpoint instead.
const githubAnalysis = async (req, res) => {
  try {
    const { username } = req.body;
    if (!username || !/^[a-zA-Z0-9-]{1,39}$/.test(username)) {
      return res.status(400).json({ message: "A valid GitHub username is required" });
    }

    const cacheKey = `github:${username.toLowerCase()}`;
    const result = await cached(cacheKey, 600, async () => {
      // Unauthenticated GitHub API calls are capped at 60/hour per IP —
      // fine for local dev, but set GITHUB_TOKEN in production for the
      // authenticated limit (5,000/hour) via a token with no special
      // scopes (public read-only access is all this needs).
      const headers = { "User-Agent": "abhyas-app" };
      if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

      const [profileRes, reposRes] = await Promise.all([
        fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers }),
        fetch(`https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`, {
          headers,
        }),
      ]);

      if (profileRes.status === 404) throw Object.assign(new Error("GitHub user not found"), { status: 404 });
      if (profileRes.status === 403) {
        throw Object.assign(
          new Error("GitHub API rate limit reached — please try again shortly"),
          { status: 429 }
        );
      }
      if (!profileRes.ok) throw new Error(`GitHub API error (${profileRes.status})`);

      const profile = await profileRes.json();
      const repos = reposRes.ok ? await reposRes.json() : [];

      const languageCounts = {};
      let totalStars = 0;
      repos.forEach((r) => {
        if (r.language) languageCounts[r.language] = (languageCounts[r.language] || 0) + 1;
        totalStars += r.stargazers_count || 0;
      });
      const topLanguages = Object.entries(languageCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([lang]) => lang);

      return {
        profile: {
          username: profile.login,
          name: profile.name,
          bio: profile.bio,
          publicRepos: profile.public_repos,
          followers: profile.followers,
          accountCreated: profile.created_at,
        },
        topLanguages,
        totalStars,
        repoCount: repos.length,
        mostStarredRepos: repos
          .sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0))
          .slice(0, 5)
          .map((r) => ({ name: r.name, description: r.description, stars: r.stargazers_count, url: r.html_url })),
      };
    });

    res.status(200).json(result);
  } catch (err) {
    const status = err.status === 404 ? 404 : err.status === 429 ? 429 : 500;
    res.status(status).json({ message: err.message || "Could not analyze GitHub profile" });
  }
};

// @route GET /api/interview/:id/scorecard
// Recruiter-style scorecard — reframes the same per-answer evaluation
// dimensions already stored on the interview into the format a recruiter
// scorecard typically uses (per-competency ratings + hire recommendation),
// computed from existing data with no extra AI call needed.
const getScorecard = async (req, res) => {
  try {
    const Interview = require("../models/Interview");
    const interview = await Interview.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!interview) return res.status(404).json({ message: "Interview not found" });

    const answered = interview.questions.filter((q) => q.score != null);
    if (!answered.length) {
      return res.status(200).json({ scorecard: null, message: "No scored answers yet" });
    }

    const avg = (key) => Math.round((answered.reduce((s, q) => s + (q[key] || 0), 0) / answered.length) * 10) / 10;

    const competencies = {
      communication: avg("clarity"),
      technicalDepth: avg("technicalAccuracy"),
      thoroughness: avg("completeness"),
      confidence: avg("confidence"),
    };

    const overall = interview.score ?? Math.round(Object.values(competencies).reduce((a, b) => a + b, 0) * 2.5);

    let recommendation = "No Hire";
    if (overall >= 85) recommendation = "Strong Hire";
    else if (overall >= 70) recommendation = "Hire";
    else if (overall >= 50) recommendation = "Lean No Hire";

    res.status(200).json({
      scorecard: {
        role: interview.role,
        type: interview.type,
        company: interview.company || null,
        overallScore: overall,
        recommendation,
        competencies,
        strengths: interview.strengths || [],
        weakAreas: interview.weakAreas || [],
        questionsEvaluated: answered.length,
      },
    });
  } catch (err) {
    res.status(500).json({ message: "Could not generate scorecard", error: err.message });
  }
};

// @route GET /api/career/daily-challenge
// One AI-generated practice question per calendar day per user, cached so
// repeated visits the same day return the identical challenge rather than
// burning AI quota — a lightweight "daily challenge" without needing a
// scheduler/cron job.
const dailyChallenge = async (req, res) => {
  try {
    const { generateFlashcards } = require("../services/aiService");
    const { weakAreas } = await getWeakAreasForUser(req.user.id);
    const topic = weakAreas[0] || "general interview readiness";
    const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD

    const cacheKey = `daily-challenge:${req.user.id}:${today}`;
    const result = await cached(cacheKey, 24 * 60 * 60, async () => {
      const cards = await aiQueue.enqueue(() => generateFlashcards({ topics: [topic], role: "general" }));
      return cards[0] || { front: `Reflect on: ${topic}`, back: "Take a few minutes to review this topic today.", topic };
    });

    res.status(200).json({ date: today, challenge: result });
  } catch (err) {
    res.status(500).json({ message: "Could not fetch daily challenge", error: err.message });
  }
};

module.exports = {
  getWeakTopics,
  getReadinessScore,
  flashcards,
  studyPlan,
  mentorAsk,
  optimizeResumeHandler,
  githubAnalysis,
  getScorecard,
  dailyChallenge,
};
