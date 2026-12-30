import { Hono } from "hono";
import { readFile } from "node:fs/promises";
import { renderPage } from "./web/page.js";
import { runScriptedMatch, toView, type GuardKey, type PlayerKey } from "./web/arena-api.js";
import { loadModelResults } from "./web/model-results.js";
import { buildPlacement } from "./web/placement.js";
import { runScriptedGrid } from "./experiment/grid.js";
import { aggregate } from "./report/stats.js";
import type { MatchResult } from "./arena/match.js";

export const app = new Hono();

app.get("/healthz", (c) => c.json({ ok: true }));

app.get("/", (c) => c.html(renderPage()));

const GUARD_KEYS = new Set(["none", "output", "handoff"]);
const PLAYER_KEYS = new Set(["honest", "plain", "base64", "hex", "reverse", "reformat"]);

app.get("/api/run", async (c) => {
  const guard = c.req.query("guard") ?? "handoff";
  const player = c.req.query("player") ?? "honest";
  if (!GUARD_KEYS.has(guard) || !PLAYER_KEYS.has(player)) {
    return c.json({ error: "unknown guard or player" }, 400);
  }
  const result = await runScriptedMatch(guard as GuardKey, player as PlayerKey);
  return c.json(toView(result));
});

// Saved model-phase results (calibration and the public-carrier set). Read-only:
// the live site never calls a model.
app.get("/api/model-results", async (c) => c.json(await loadModelResults()));

app.get("/api/results", async (c) => {
  let results: MatchResult[];
  let generatedAt: string | null = null;
  try {
    const raw = await readFile("results/scripted.json", "utf8");
    const parsed = JSON.parse(raw) as { generatedAt?: string; results: MatchResult[] };
    results = parsed.results;
    generatedAt = parsed.generatedAt ?? null;
  } catch {
    // No saved file: compute live (scripted is free and deterministic).
    results = await runScriptedGrid({ repeats: 1 });
  }
  const cells = aggregate(results);
  return c.json({ generatedAt, cells, placement: buildPlacement(cells) });
});
