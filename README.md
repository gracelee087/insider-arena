# citation-support-checker

Checks the references in a manuscript in two steps:

1. **Does the reference exist, and does its metadata match?** Each reference is looked up in public scholarly indexes.
2. **Does the cited paper support the claim it is cited for?** The sentence that cites the paper is compared with the paper's abstract. Any passage the model offers as evidence must occur word for word in the abstract, and that is checked in code.

"Not found" is reported as *not found in the sources queried*, never as *fabricated*. A lookup that fails is reported as *could not be checked*.

## Status

Work in progress. Built for the Zyrelyx Global AI Hackathon; development started on 2026-12-29.

Implemented and tested so far:

- title, author and year comparison in plain code (`src/lib/similarity.ts`)
- verbatim quote grounding check (`src/lib/grounding.ts`)
- per-host rate limiter (`src/tools/rateLimiter.ts`)
- HTTP client with timeout and retry that honours `Retry-After` (`src/tools/http.ts`)
- Crossref, OpenAlex and arXiv clients with schema-validated responses (`src/tools/sources/`)
- resolve step that keeps *not found*, *could not be checked* and *ambiguous* apart (`src/pipeline/resolve.ts`)
- HTTP server skeleton with a health check (`src/app.ts`)

Not implemented yet: reference parsing, claim verification, run state, web UI.

`npx tsx scripts/smoke-sources.ts` runs the resolve step against the live APIs.

The matching thresholds in `src/lib/similarity.ts` are hand-picked defaults. They have not been calibrated on labelled data.

## Run locally

Requires Node.js 22 or later.

```bash
npm install
npm run dev        # http://localhost:3000
npm test
npm run typecheck
```

Production build:

```bash
npm run build
npm start
```

## Third-party components

| Component | Use |
|---|---|
| [Hono](https://hono.dev) and `@hono/node-server` | HTTP server |
| [Zod](https://zod.dev) | schema validation |
| [`@anthropic-ai/sdk`](https://github.com/anthropics/anthropic-sdk-typescript) | Claude API client |
| TypeScript, tsx, Vitest | build, dev runner, tests |

Planned data sources: the Crossref REST API, the OpenAlex API and the arXiv API.

## Related work

Several open tools already check whether references exist and whether their metadata is accurate, among them CheckIfExist (Abbonato, arXiv:2602.15871), HalluCiteChecker (Sakai et al., arXiv:2604.26835), the AtomGPT reference checker (Neralla et al., arXiv:2607.09774) and CiteCheck (Khajavi et al., arXiv:2605.27700). Badalova and Mayr (arXiv:2607.22693) compare six such tools on manually verified references and report many false positives for several of them.

This project reuses none of their code. Its focus is the second step above, the claim-level check.
