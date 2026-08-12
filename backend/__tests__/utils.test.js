const { retry } = require("../utils/retry");
const { AsyncQueue } = require("../utils/aiQueue");
const AppError = require("../utils/AppError");
const { normalizeError } = require("../middleware/errorHandler");

describe("retry()", () => {
  test("succeeds immediately when the function doesn't throw", async () => {
    const result = await retry(async () => "ok", { retries: 3 });
    expect(result).toBe("ok");
  });

  test("retries on a retryable error and eventually succeeds", async () => {
    let attempts = 0;
    const result = await retry(
      async () => {
        attempts += 1;
        if (attempts < 3) throw new Error("Groq API error (503): temporary");
        return "recovered";
      },
      { retries: 3, baseDelayMs: 1 }
    );
    expect(result).toBe("recovered");
    expect(attempts).toBe(3);
  });

  test("does not retry a non-retryable (4xx-style) error", async () => {
    let attempts = 0;
    await expect(
      retry(
        async () => {
          attempts += 1;
          throw new Error("Groq API error (401): bad key");
        },
        { retries: 3, baseDelayMs: 1 }
      )
    ).rejects.toThrow("401");
    expect(attempts).toBe(1);
  });

  test("gives up after exhausting retries", async () => {
    let attempts = 0;
    await expect(
      retry(
        async () => {
          attempts += 1;
          throw new Error("Groq API error (500): still down");
        },
        { retries: 2, baseDelayMs: 1 }
      )
    ).rejects.toThrow("500");
    expect(attempts).toBe(3); // initial attempt + 2 retries
  });
});

describe("AsyncQueue", () => {
  test("never exceeds the configured concurrency", async () => {
    const queue = new AsyncQueue({ concurrency: 2 });
    let active = 0;
    let peak = 0;

    const job = () => async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 20));
      active -= 1;
      return true;
    };

    await Promise.all([1, 2, 3, 4, 5].map(() => queue.enqueue(job())));
    expect(peak).toBeLessThanOrEqual(2);
  });

  test("propagates errors from individual jobs without breaking the queue", async () => {
    const queue = new AsyncQueue({ concurrency: 2 });
    await expect(queue.enqueue(async () => { throw new Error("boom"); })).rejects.toThrow("boom");
    // Queue should still work after a job fails
    const result = await queue.enqueue(async () => "still works");
    expect(result).toBe("still works");
  });
});

describe("AppError", () => {
  test("factory methods set the right status codes", () => {
    expect(AppError.badRequest("x").statusCode).toBe(400);
    expect(AppError.unauthorized().statusCode).toBe(401);
    expect(AppError.forbidden().statusCode).toBe(403);
    expect(AppError.notFound().statusCode).toBe(404);
    expect(AppError.conflict("x").statusCode).toBe(409);
    expect(AppError.tooManyRequests().statusCode).toBe(429);
  });

  test("is marked operational so the error handler treats it as expected", () => {
    expect(AppError.badRequest("bad input").isOperational).toBe(true);
  });
});

describe("normalizeError()", () => {
  test("maps a Mongoose ValidationError to 400", () => {
    const err = {
      name: "ValidationError",
      errors: { email: { message: "Email is invalid" } },
    };
    const { status, message } = normalizeError(err);
    expect(status).toBe(400);
    expect(message).toBe("Email is invalid");
  });

  test("maps a Mongo duplicate-key error to 409", () => {
    const err = { code: 11000, keyPattern: { email: 1 } };
    const { status, message } = normalizeError(err);
    expect(status).toBe(409);
    expect(message).toMatch(/email/);
  });

  test("maps a CastError to 400", () => {
    const err = { name: "CastError", path: "_id" };
    const { status } = normalizeError(err);
    expect(status).toBe(400);
  });

  test("falls back to 500 for an unrecognized error", () => {
    const err = new Error("something broke");
    const { status, message } = normalizeError(err);
    expect(status).toBe(500);
    expect(message).toBe("something broke");
  });
});
