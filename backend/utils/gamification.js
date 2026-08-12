/**
 * Gamification rules, centralized so XP/streak/badge logic isn't
 * duplicated across controllers. Pure-ish: takes a user doc + event
 * details, mutates the relevant gamification fields on it, and returns a
 * summary of what changed (useful for "+20 XP" toast-style UI feedback).
 * Callers are responsible for calling user.save().
 */

const XP_RULES = {
  INTERVIEW_COMPLETED: 20,
  HIGH_SCORE_BONUS: 15, // score >= 80
  FIRST_INTERVIEW_OF_DAY: 10,
};

const BADGE_DEFINITIONS = [
  { id: "first-interview", label: "First Steps", description: "Completed your first interview", check: (u) => u.gamification.totalCompleted >= 1 },
  { id: "five-interviews", label: "Getting Serious", description: "Completed 5 interviews", check: (u) => u.gamification.totalCompleted >= 5 },
  { id: "twentyfive-interviews", label: "Interview Veteran", description: "Completed 25 interviews", check: (u) => u.gamification.totalCompleted >= 25 },
  { id: "streak-3", label: "On a Roll", description: "3-day practice streak", check: (u) => u.gamification.streak >= 3 },
  { id: "streak-7", label: "Consistency Champion", description: "7-day practice streak", check: (u) => u.gamification.streak >= 7 },
  { id: "high-scorer", label: "Sharp Shooter", description: "Scored 90+ on an interview", check: (u, ctx) => (ctx?.score ?? 0) >= 90 },
];

function isSameCalendarDay(a, b) {
  if (!a || !b) return false;
  return a.toDateString() === b.toDateString();
}

function isYesterday(lastDate, today) {
  if (!lastDate) return false;
  const y = new Date(today);
  y.setDate(y.getDate() - 1);
  return isSameCalendarDay(lastDate, y);
}

/**
 * Call once when an interview is completed. Updates streak, XP, and any
 * newly-unlocked badges on the user doc (caller must still user.save()).
 */
function recordInterviewCompletion(user, { score } = {}) {
  const now = new Date();
  user.gamification = user.gamification || { xp: 0, streak: 0, longestStreak: 0, totalCompleted: 0, badges: [], lastActiveDate: null };
  const g = user.gamification;

  const isFirstToday = !isSameCalendarDay(g.lastActiveDate, now);

  // Streak: consecutive calendar days with at least one completed interview.
  if (isFirstToday) {
    g.streak = isYesterday(g.lastActiveDate, now) ? g.streak + 1 : 1;
    g.longestStreak = Math.max(g.longestStreak || 0, g.streak);
  }

  let xpGained = XP_RULES.INTERVIEW_COMPLETED;
  if (typeof score === "number" && score >= 80) xpGained += XP_RULES.HIGH_SCORE_BONUS;
  if (isFirstToday) xpGained += XP_RULES.FIRST_INTERVIEW_OF_DAY;

  g.xp = (g.xp || 0) + xpGained;
  g.totalCompleted = (g.totalCompleted || 0) + 1;
  g.lastActiveDate = now;

  const newlyUnlocked = [];
  for (const badge of BADGE_DEFINITIONS) {
    const already = g.badges?.includes(badge.id);
    if (!already && badge.check(user, { score })) {
      g.badges = [...(g.badges || []), badge.id];
      newlyUnlocked.push({ id: badge.id, label: badge.label, description: badge.description });
    }
  }

  return { xpGained, newlyUnlocked, streak: g.streak, totalXp: g.xp };
}

function badgeCatalog() {
  return BADGE_DEFINITIONS.map(({ id, label, description }) => ({ id, label, description }));
}

module.exports = { recordInterviewCompletion, badgeCatalog, XP_RULES };
