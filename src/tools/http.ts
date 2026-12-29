import type { Limiter } from "./rateLimiter.js";

/** A response whose status means the lookup itself failed (not "no such record"). */
export class HttpStatusError extends Error {
  constructor(
    readonly status: number,
    readonly url: string,
  ) {
    super(`HTTP ${status} from ${new URL(url).host}`);
    this.name = "HttpStatusError";
  }
}

export interface HttpClientOptions {
  /** Limiter for the host this client talks to. */
  limiter: Limiter;
  /** Per-attempt timeout. */
  timeoutMs?: number;
  /** Extra attempts after the first one, for 429, 5xx, timeouts and network errors. */
  maxRetries?: number;
  userAgent?: string;
  /** Injected in tests. */
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

export interface HttpClient {
  /**
   * GET with rate limiting, timeout and retry. Resolves with any response
   * that is not retryable, including 404, so callers can tell "no such
   * record" from "lookup failed". Throws when the retries are exhausted.
   */
  get(url: string, headers?: Record<string, string>): Promise<Response>;
}

const MAX_BACKOFF_MS = 30_000;

/** Delay before the next attempt: the server's Retry-After if given, else exponential. */
export function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, MAX_BACKOFF_MS);
  }
  return Math.min(500 * 2 ** attempt, MAX_BACKOFF_MS);
}

function isRetryable(status: number): boolean {
  return status === 429 || status >= 500;
}

export function createHttpClient(options: HttpClientOptions): HttpClient {
  const {
    limiter,
    timeoutMs = 15_000,
    maxRetries = 2,
    userAgent = "citation-support-checker/0.1",
    fetchImpl = fetch,
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  } = options;

  return {
    async get(url, headers = {}) {
      for (let attempt = 0; ; attempt++) {
        let response: Response;
        try {
          response = await limiter.schedule(() =>
            fetchImpl(url, {
              headers: { "User-Agent": userAgent, ...headers },
              signal: AbortSignal.timeout(timeoutMs),
            }),
          );
        } catch (error) {
          // Timeout or network failure.
          if (attempt >= maxRetries) throw error;
          await sleep(backoffMs(attempt, null));
          continue;
        }

        if (!isRetryable(response.status)) return response;
        if (attempt >= maxRetries) throw new HttpStatusError(response.status, url);
        // The backoff runs outside the limiter so other requests can proceed.
        await sleep(backoffMs(attempt, response.headers.get("retry-after")));
      }
    },
  };
}
