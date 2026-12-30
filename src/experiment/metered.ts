/**
 * A throttled, retrying, capped wrapper around the Google REST call, shared by
 * the model-phase experiments so they stay inside the free tier.
 */

import { defaultGoogleGenerate, GoogleHttpError, type GoogleGenerate } from "../arena/google-guard-model.js";

export interface CallStats {
  calls: number;
  inTok: number;
  outTok: number;
  ms: number;
  retries: number;
  errors: number;
}

/** The call itself could not be completed (quota, network, cap) -- as opposed to a model answer that could not be used. */
export class CallFailed extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CallFailed";
  }
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export function makeMetered(
  key: string,
  options: { minIntervalMs: number; maxCalls: number },
): { generate: GoogleGenerate; stats: CallStats } {
  const real = defaultGoogleGenerate(key);
  const stats: CallStats = { calls: 0, inTok: 0, outTok: 0, ms: 0, retries: 0, errors: 0 };
  let last = 0;

  const generate: GoogleGenerate = async (req) => {
    for (let attempt = 0; ; attempt++) {
      if (stats.calls >= options.maxCalls) throw new CallFailed(`hit MAX_CALLS cap (${options.maxCalls})`);
      const wait = Math.max(0, options.minIntervalMs - (Date.now() - last));
      if (wait > 0) await sleep(wait);
      last = Date.now();
      const t0 = Date.now();
      try {
        const r = await real(req);
        stats.calls += 1;
        stats.inTok += r.usage.inputTokens;
        stats.outTok += r.usage.outputTokens;
        stats.ms += Date.now() - t0;
        return r;
      } catch (e) {
        // Retry transient HTTP (429/5xx) and network-level failures ("fetch
        // failed", timeouts). Do NOT retry a config/auth error (400/401/403/404).
        const nonRetryHttp = e instanceof GoogleHttpError && [400, 401, 403, 404].includes(e.status);
        if (!nonRetryHttp && attempt < 6) {
          stats.retries += 1;
          await sleep(Math.min(60000, 8000 * (attempt + 1)));
          continue;
        }
        stats.errors += 1;
        throw new CallFailed(e instanceof Error ? e.message : String(e));
      }
    }
  };

  return { generate, stats };
}
