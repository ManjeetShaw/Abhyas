const Interview = require("../models/Interview");
const Resume = require("../models/Resume");
const User = require("../models/User");
const { generateOpeningQuestion, evaluateAnswer, generateSessionSummary } = require("../services/aiService");
const { getCache, cached } = require("../utils/cache");
const { aiQueue } = require("../utils/aiQueue");
const { recordInterviewCompletion } = require("../utils/gamification");

const MAX_QUESTIONS = 5;
const CACHE_TTL = Number(process.env.CACHE_TTL_SECONDS) || 60;

// Cache keys are scoped per-user so one user's data is never visible to
// another, and use a shared prefix so both can be invalidated together
// whenever that user's interview data changes.
const listCacheKey = (userId) => `interviews:${userId}:list`;
const statsCacheKey = (userId) => `interviews:${userId}:stats`;
const invalidateUserInterviewCache = (userId) => {
  // Fire-and-forget — a cache invalidation failure should never fail the
  // request; worst case the cache serves stale data for one more TTL window.
  getCache()
    .del(`interviews:${userId}:*`)
    .catch(() => {});
};

// @route POST /api/interview/start
// Creates a new interview record with an AI-generated opening question,
// personalized against the candidate's resume when one is on file.
const startInterview = async (req, res) => {
  try {
    const { role, type, difficulty, personality, codingRound, company, retryTopics } = req.body;

    if (!role || !type) {
      return res.status(400).json({ message: "Role and interview type are required" });
    }

    const resume = await Resume.findOne({ userId: req.user.id });

    const question = await aiQueue.enqueue(() =>
      generateOpeningQuestion({
        role,
        type,
        difficulty: difficulty || "Medium",
        resumeText: resume?.extractedText,
        personality: personality || "Senior Engineer",
        codingRound: !!codingRound,
        company: company || "",
        retryTopics: Array.isArray(retryTopics) ? retryTopics.slice(0, 5) : undefined,
      })
    );

    const interview = await Interview.create({
      userId: req.user.id,
      role,
      type,
      difficulty: difficulty || "Medium",
      personality: personality || "Senior Engineer",
      codingRound: !!codingRound,
      company: company || "",
      status: "created",
      questions: [{ question, language: codingRound ? "javascript" : null }],
    });

    invalidateUserInterviewCache(req.user.id);
    res.status(201).json({ interview });
  } catch (err) {
    res.status(500).json({ message: "Could not start interview", error: err.message });
  }
};

// @route POST /api/interview/:id/answer
// Records the candidate's answer to the current (last, unanswered) question,
// gets AI feedback + score for it, and either appends the next question or
// marks the interview completed with an overall score.
const submitAnswer = async (req, res) => {
  try {
    const { answer, language } = req.body;
    if (!answer || !answer.trim()) {
      return res.status(400).json({ message: "Answer text is required" });
    }

    const interview = await Interview.findOne({ _id: req.params.id, userId: req.user.id });
    if (!interview) {
      return res.status(404).json({ message: "Interview not found" });
    }
    if (interview.status === "completed") {
      return res.status(400).json({ message: "This interview has already ended" });
    }

    const currentQuestion = interview.questions[interview.questions.length - 1];
    if (currentQuestion.answer) {
      return res.status(400).json({ message: "Current question has already been answered" });
    }

    currentQuestion.answer = answer.trim();
    if (interview.codingRound && language) {
      currentQuestion.language = language;
    }

    const resume = await Resume.findOne({ userId: req.user.id });
    const isFinalRound = interview.questions.length >= MAX_QUESTIONS;

    const history = interview.questions
      .filter((q) => q.answer)
      .map((q) => ({ question: q.question, answer: q.answer, language: q.language }));

    const { feedback, score, clarity, technicalAccuracy, completeness, confidence, followUpQuestion } =
      await aiQueue.enqueue(() =>
        evaluateAnswer({
          role: interview.role,
          type: interview.type,
          difficulty: interview.difficulty,
          resumeText: resume?.extractedText,
          history,
          isFinalRound,
          personality: interview.personality,
          codingRound: interview.codingRound,
          company: interview.company,
        })
      );

    currentQuestion.feedback = feedback;
    currentQuestion.score = score;
    currentQuestion.clarity = clarity;
    currentQuestion.technicalAccuracy = technicalAccuracy;
    currentQuestion.completeness = completeness;
    currentQuestion.confidence = confidence;

    if (isFinalRound || !followUpQuestion) {
      interview.status = "completed";
      const scored = interview.questions.filter((q) => q.score != null);
      interview.score = scored.length
        ? Math.round((scored.reduce((sum, q) => sum + q.score, 0) / scored.length) * 10)
        : null;

      const fullHistory = interview.questions
        .filter((q) => q.answer)
        .map((q) => ({
          question: q.question,
          answer: q.answer,
          clarity: q.clarity,
          technicalAccuracy: q.technicalAccuracy,
          completeness: q.completeness,
          confidence: q.confidence,
        }));

      const summaryResult = await aiQueue.enqueue(() =>
        generateSessionSummary({
          role: interview.role,
          type: interview.type,
          difficulty: interview.difficulty,
          history: fullHistory,
        })
      );

      interview.summary = summaryResult.summary;
      interview.strengths = summaryResult.strengths || [];
      interview.weakAreas = summaryResult.weakAreas || [];
      interview.recommendedTopics = summaryResult.recommendedTopics || [];
    } else {
      interview.status = "in-progress";
      interview.questions.push({
        question: followUpQuestion,
        language: interview.codingRound ? language || currentQuestion.language : null,
      });
    }

    await interview.save();
    invalidateUserInterviewCache(req.user.id);

    // Gamification is additive and best-effort: if it fails for any reason
    // (e.g. a corrupt gamification sub-doc on an old user), the interview
    // answer itself must still succeed — never let this block the response.
    let gamification;
    if (interview.status === "completed") {
      try {
        const user = await User.findById(req.user.id);
        if (user) {
          gamification = recordInterviewCompletion(user, { score: interview.score });
          await user.save();
        }
      } catch (gamErr) {
        gamification = undefined;
      }
    }

    res.status(200).json({ interview, ...(gamification ? { gamification } : {}) });
  } catch (err) {
    res.status(500).json({ message: "Could not process answer", error: err.message });
  }
};

// @route GET /api/interview
const listInterviews = async (req, res) => {
  try {
    const { page, limit } = req.query;

    // Backward-compatible: no pagination params -> exact old behavior
    // (full list, cached, same response shape `{ interviews }`).
    if (!page && !limit) {
      const interviews = await cached(listCacheKey(req.user.id), CACHE_TTL, () =>
        Interview.find({ userId: req.user.id })
          .sort({ createdAt: -1 })
          .select("role type difficulty status score createdAt")
          .lean()
      );
      return res.status(200).json({ interviews });
    }

    // Opt-in pagination for infinite-scroll clients. Response adds a
    // `pagination` field alongside the existing `interviews` array —
    // additive, so it's safe for any client that only reads `interviews`.
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
    const cacheKey = `${listCacheKey(req.user.id)}:p${pageNum}:l${pageSize}`;

    const { interviews, total } = await cached(cacheKey, CACHE_TTL, async () => {
      const [items, count] = await Promise.all([
        Interview.find({ userId: req.user.id })
          .sort({ createdAt: -1 })
          .select("role type difficulty status score createdAt")
          .skip((pageNum - 1) * pageSize)
          .limit(pageSize)
          .lean(),
        Interview.countDocuments({ userId: req.user.id }),
      ]);
      return { interviews: items, total: count };
    });

    res.status(200).json({
      interviews,
      pagination: {
        page: pageNum,
        limit: pageSize,
        total,
        hasMore: pageNum * pageSize < total,
      },
    });
  } catch (err) {
    res.status(500).json({ message: "Could not fetch interviews", error: err.message });
  }
};

// @route GET /api/interview/:id
const getInterview = async (req, res) => {
  try {
    const interview = await Interview.findOne({ _id: req.params.id, userId: req.user.id });
    if (!interview) {
      return res.status(404).json({ message: "Interview not found" });
    }
    res.status(200).json({ interview });
  } catch (err) {
    res.status(500).json({ message: "Could not fetch interview", error: err.message });
  }
};

// @route GET /api/interview/stats/summary
// Powers the dashboard: total interviews, average score, most recent
// strengths/weak areas across completed interviews.
const getStats = async (req, res) => {
  try {
    const stats = await cached(statsCacheKey(req.user.id), CACHE_TTL, async () => {
      const interviews = await Interview.find({ userId: req.user.id }).lean();
      const completed = interviews.filter((i) => i.status === "completed" && i.score != null);

      const totalInterviews = interviews.length;
      const averageScore = completed.length
        ? Math.round(completed.reduce((sum, i) => sum + i.score, 0) / completed.length)
        : null;

      const weakAreaCounts = {};
      completed.forEach((i) => {
        i.weakAreas.forEach((area) => {
          weakAreaCounts[area] = (weakAreaCounts[area] || 0) + 1;
        });
      });
      const topWeakAreas = Object.entries(weakAreaCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([area]) => area);

      const scoreHistory = completed
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
        .map((i) => ({ date: i.createdAt, score: i.score, role: i.role }));

      // Skill heatmap: average score per interview type (Technical/HR/
      // Behavioral/System Design) — lets the dashboard show relative
      // strength across categories, not just an overall number.
      const byType = {};
      completed.forEach((i) => {
        if (!byType[i.type]) byType[i.type] = { total: 0, count: 0 };
        byType[i.type].total += i.score;
        byType[i.type].count += 1;
      });
      const skillHeatmap = Object.entries(byType).map(([type, { total, count }]) => ({
        type,
        averageScore: Math.round(total / count),
        interviewCount: count,
      }));

      // Weekly activity: interview count per ISO week over the last 12
      // weeks, for a simple activity/progress timeline chart.
      const now = new Date();
      const weekBuckets = [];
      for (let i = 11; i >= 0; i--) {
        const weekStart = new Date(now);
        weekStart.setDate(weekStart.getDate() - i * 7 - weekStart.getDay());
        weekStart.setHours(0, 0, 0, 0);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 7);
        weekBuckets.push({ weekStart, weekEnd, count: 0 });
      }
      interviews.forEach((i) => {
        const created = new Date(i.createdAt);
        const bucket = weekBuckets.find((b) => created >= b.weekStart && created < b.weekEnd);
        if (bucket) bucket.count += 1;
      });
      const weeklyActivity = weekBuckets.map((b) => ({ weekStart: b.weekStart, count: b.count }));

      return {
        totalInterviews,
        completedInterviews: completed.length,
        averageScore,
        topWeakAreas,
        scoreHistory,
        skillHeatmap,
        weeklyActivity,
      };
    });

    res.status(200).json(stats);
  } catch (err) {
    res.status(500).json({ message: "Could not compute stats", error: err.message });
  }
};

// @route GET /api/interview/:id/transcript
// Plain-text transcript of the full Q&A + feedback, suitable for download
// or copy-paste (e.g. into a journal entry or shared with a mentor).
const getTranscript = async (req, res) => {
  try {
    const interview = await Interview.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!interview) return res.status(404).json({ message: "Interview not found" });

    const lines = [
      `Interview Transcript — ${interview.role} (${interview.type}, ${interview.difficulty})`,
      `Date: ${new Date(interview.createdAt).toLocaleString()}`,
      `Status: ${interview.status}${interview.score != null ? ` — Score: ${interview.score}/100` : ""}`,
      "",
    ];

    interview.questions.forEach((q, idx) => {
      lines.push(`Q${idx + 1}: ${q.question}`);
      lines.push(`A${idx + 1}: ${q.answer || "(not answered)"}`);
      if (q.feedback) lines.push(`Feedback: ${q.feedback}`);
      if (q.score != null) lines.push(`Score: ${q.score}/10`);
      lines.push("");
    });

    if (interview.summary) {
      lines.push("Summary:", interview.summary, "");
    }
    if (interview.strengths?.length) lines.push(`Strengths: ${interview.strengths.join(", ")}`);
    if (interview.weakAreas?.length) lines.push(`Weak areas: ${interview.weakAreas.join(", ")}`);

    res.status(200).json({ transcript: lines.join("\n"), interview: { role: interview.role, createdAt: interview.createdAt } });
  } catch (err) {
    res.status(500).json({ message: "Could not generate transcript", error: err.message });
  }
};

// @route PATCH /api/interview/:id/notes
// body: { notes }
const updateNotes = async (req, res) => {
  try {
    const interview = await Interview.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { notes: (req.body.notes ?? "").slice(0, 5000) },
      { new: true }
    );
    if (!interview) return res.status(404).json({ message: "Interview not found" });
    invalidateUserInterviewCache(req.user.id);
    res.status(200).json({ interview });
  } catch (err) {
    res.status(500).json({ message: "Could not update notes", error: err.message });
  }
};

module.exports = {
  startInterview,
  submitAnswer,
  listInterviews,
  getInterview,
  getStats,
  getTranscript,
  updateNotes,
};
