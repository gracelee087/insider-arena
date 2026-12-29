/**
 * Per-host request limiter.
 *
 * Each metadata source publishes its own limits (requests per second and
 * concurrent connections). One limiter per host keeps us inside them however
 * many references are being resolved in parallel.
 */

export interface LimiterOptions {
  /** Minimum time between the starts of two consecutive requests. */
  minIntervalMs: number;
  /** Maximum number of requests in flight at once. */
  maxConcurrent: number;
}

export interface Limiter {
  schedule<T>(task: () => Promise<T>): Promise<T>;
}

export function createLimiter(options: LimiterOptions): Limiter {
  const { minIntervalMs, maxConcurrent } = options;
  const queue: Array<() => void> = [];
  let inFlight = 0;
  let nextStartAt = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  function pump(): void {
    if (timer !== null || inFlight >= maxConcurrent || queue.length === 0) return;

    const wait = nextStartAt - Date.now();
    if (wait > 0) {
      timer = setTimeout(() => {
        timer = null;
        pump();
      }, wait);
      return;
    }

    const start = queue.shift();
    if (start === undefined) return;
    inFlight += 1;
    nextStartAt = Date.now() + minIntervalMs;
    start();
    pump();
  }

  return {
    schedule<T>(task: () => Promise<T>): Promise<T> {
      return new Promise<T>((resolve, reject) => {
        queue.push(() => {
          // Promise.resolve().then() also catches a task that throws synchronously,
          // so a slot is always released.
          Promise.resolve()
            .then(task)
            .then(resolve, reject)
            .finally(() => {
              inFlight -= 1;
              pump();
            });
        });
        pump();
      });
    },
  };
}
