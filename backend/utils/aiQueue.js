const logger = require("./logger");

/**
 * A minimal concurrency-limited job queue — no external dependency (Bull/
 * Redis) required, so it works out of the box in any deployment. Jobs are
 * plain async functions; the queue just makes sure no more than
 * `concurrency` of them run at once, queuing the rest in FIFO order.
 *
 * This runs in-process, so it resets on restart and doesn't share state
 * across multiple server instances — appropriate for "smooth bursts of AI
 * calls on a single instance" rather than a durable, cross-instance job
 * system. If/when the app scales to multiple instances behind a load
 * balancer, swap this implementation for a real queue (BullMQ + Redis)
 * behind the same `enqueue()` interface.
 */
class AsyncQueue {
  constructor({ concurrency = 5, label = "queue" } = {}) {
    this.concurrency = concurrency;
    this.label = label;
    this.active = 0;
    this.pending = [];
  }

  enqueue(task) {
    return new Promise((resolve, reject) => {
      this.pending.push({ task, resolve, reject });
      this._drain();
    });
  }

  _drain() {
    while (this.active < this.concurrency && this.pending.length > 0) {
      const { task, resolve, reject } = this.pending.shift();
      this.active += 1;
      Promise.resolve()
        .then(task)
        .then(resolve, reject)
        .finally(() => {
          this.active -= 1;
          this._drain();
        });
    }
  }

  get stats() {
    return { active: this.active, pending: this.pending.length, concurrency: this.concurrency };
  }
}

// One shared queue for all AI (Groq) calls — bounds how many concurrent
// upstream requests the app makes regardless of how many users hit
// /interview/start or /interview/:id/answer at the same instant.
const aiQueue = new AsyncQueue({
  concurrency: Number(process.env.AI_QUEUE_CONCURRENCY) || 5,
  label: "ai-queue",
});

setInterval(() => {
  const { active, pending } = aiQueue.stats;
  if (pending > 0) logger.info({ active, pending }, "AI queue backlog");
}, 30_000).unref();

module.exports = { AsyncQueue, aiQueue };
