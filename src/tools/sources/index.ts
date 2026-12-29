import { createHttpClient } from "../http.js";
import { createLimiter } from "../rateLimiter.js";
import { createArxiv } from "./arxiv.js";
import { createCrossref } from "./crossref.js";
import { createOpenAlex } from "./openalex.js";
import type { Sources } from "./types.js";

/**
 * The live sources, each behind a limiter set from its published limits
 * (documentation read on 2026-12-29):
 *
 *   Crossref, public pool   1 query/s, 1 concurrent request
 *   OpenAlex, without a key 10 requests/s
 *   arXiv                   1 request every 3 s, single connection
 *
 * The OpenAlex setting stays well under its limit; the other two sit at it.
 */
export function createSources(options: { openAlexApiKey?: string } = {}): Sources {
  const crossrefHttp = createHttpClient({
    limiter: createLimiter({ minIntervalMs: 1000, maxConcurrent: 1 }),
  });
  const openAlexHttp = createHttpClient({
    limiter: createLimiter({ minIntervalMs: 200, maxConcurrent: 2 }),
  });
  const arxivHttp = createHttpClient({
    limiter: createLimiter({ minIntervalMs: 3000, maxConcurrent: 1 }),
  });

  return {
    crossref: createCrossref(crossrefHttp),
    openalex: createOpenAlex(
      openAlexHttp,
      options.openAlexApiKey === undefined ? {} : { apiKey: options.openAlexApiKey },
    ),
    arxiv: createArxiv(arxivHttp),
  };
}

export type { SourceName, SourceRecord, Sources } from "./types.js";
