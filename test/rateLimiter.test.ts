import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLimiter } from "../src/tools/rateLimiter.js";

describe("createLimiter", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("spaces request starts by the minimum interval", async () => {
    const limiter = createLimiter({ minIntervalMs: 100, maxConcurrent: 1 });
    const base = Date.now();
    const starts: number[] = [];

    const all = Promise.all(
      [0, 1, 2].map(() =>
        limiter.schedule(async () => {
          starts.push(Date.now() - base);
        }),
      ),
    );

    await vi.advanceTimersByTimeAsync(300);
    await all;
    expect(starts).toEqual([0, 100, 200]);
  });

  it("never runs more than maxConcurrent tasks at once", async () => {
    const limiter = createLimiter({ minIntervalMs: 0, maxConcurrent: 2 });
    let running = 0;
    let peak = 0;

    const all = Promise.all(
      [0, 1, 2, 3, 4].map(() =>
        limiter.schedule(async () => {
          running += 1;
          peak = Math.max(peak, running);
          await new Promise((resolve) => setTimeout(resolve, 50));
          running -= 1;
        }),
      ),
    );

    await vi.advanceTimersByTimeAsync(500);
    await all;
    expect(peak).toBe(2);
  });

  it("passes a failure to the caller and keeps serving the queue", async () => {
    const limiter = createLimiter({ minIntervalMs: 0, maxConcurrent: 1 });

    const failed = limiter.schedule(async () => {
      throw new Error("boom");
    });
    const succeeded = limiter.schedule(async () => "ok");

    await expect(failed).rejects.toThrow("boom");
    await expect(succeeded).resolves.toBe("ok");
  });
});
