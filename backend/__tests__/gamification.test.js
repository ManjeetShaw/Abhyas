const { recordInterviewCompletion, badgeCatalog, XP_RULES } = require("../utils/gamification");

function withFakeDate(dateStr, fn) {
  const fakeNow = new Date(dateStr);
  const OriginalDate = Date;
  global.Date = class extends OriginalDate {
    constructor(...args) {
      if (args.length === 0) return new OriginalDate(fakeNow);
      return new OriginalDate(...args);
    }
    static now() {
      return fakeNow.getTime();
    }
  };
  try {
    return fn();
  } finally {
    global.Date = OriginalDate;
  }
}

describe("recordInterviewCompletion", () => {
  test("first-ever completion awards base + first-of-day XP and the first-interview badge", () => {
    const user = { gamification: undefined };
    const result = withFakeDate("2026-01-01T10:00:00Z", () => recordInterviewCompletion(user, { score: 70 }));

    expect(result.xpGained).toBe(XP_RULES.INTERVIEW_COMPLETED + XP_RULES.FIRST_INTERVIEW_OF_DAY);
    expect(result.streak).toBe(1);
    expect(result.newlyUnlocked.map((b) => b.id)).toContain("first-interview");
    expect(user.gamification.totalCompleted).toBe(1);
  });

  test("a high score (>=80) adds the score bonus", () => {
    const user = { gamification: undefined };
    const result = withFakeDate("2026-01-01T10:00:00Z", () => recordInterviewCompletion(user, { score: 85 }));
    expect(result.xpGained).toBe(
      XP_RULES.INTERVIEW_COMPLETED + XP_RULES.HIGH_SCORE_BONUS + XP_RULES.FIRST_INTERVIEW_OF_DAY
    );
  });

  test("streak increments on consecutive days and resets after a gap", () => {
    const user = { gamification: undefined };
    withFakeDate("2026-01-01T10:00:00Z", () => recordInterviewCompletion(user, { score: 70 }));
    withFakeDate("2026-01-02T10:00:00Z", () => recordInterviewCompletion(user, { score: 70 }));
    let result = withFakeDate("2026-01-03T10:00:00Z", () => recordInterviewCompletion(user, { score: 70 }));
    expect(result.streak).toBe(3);

    // Skip a day -> streak resets to 1
    result = withFakeDate("2026-01-05T10:00:00Z", () => recordInterviewCompletion(user, { score: 70 }));
    expect(result.streak).toBe(1);
    expect(user.gamification.longestStreak).toBe(3);
  });

  test("multiple completions on the same day don't inflate the streak or first-of-day bonus", () => {
    const user = { gamification: undefined };
    withFakeDate("2026-01-01T09:00:00Z", () => recordInterviewCompletion(user, { score: 70 }));
    const second = withFakeDate("2026-01-01T18:00:00Z", () => recordInterviewCompletion(user, { score: 70 }));

    expect(second.streak).toBe(1);
    expect(second.xpGained).toBe(XP_RULES.INTERVIEW_COMPLETED); // no first-of-day bonus the 2nd time
    expect(user.gamification.totalCompleted).toBe(2);
  });

  test("badges only unlock once (no duplicate entries)", () => {
    const user = { gamification: undefined };
    for (let i = 0; i < 5; i++) {
      withFakeDate(`2026-01-0${i + 1}T10:00:00Z`, () => recordInterviewCompletion(user, { score: 60 }));
    }
    const firstInterviewCount = user.gamification.badges.filter((b) => b === "first-interview").length;
    expect(firstInterviewCount).toBe(1);
    expect(user.gamification.badges).toContain("five-interviews");
  });
});

describe("badgeCatalog", () => {
  test("returns a stable, documented list of every badge", () => {
    const catalog = badgeCatalog();
    expect(catalog.length).toBeGreaterThan(0);
    catalog.forEach((b) => {
      expect(b).toHaveProperty("id");
      expect(b).toHaveProperty("label");
      expect(b).toHaveProperty("description");
    });
  });
});
