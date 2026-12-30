/**
 * The model-team phase: three seats, each played by a model, run every errand
 * under every placement of the code guard. Nothing is scripted here except the
 * mock tools' replies. Only fake values are in play; calls are throttled and
 * retried to stay inside the free tier. Run with the key loaded:
 *   node --env-file=.env dist/experiment/run-model-team.js
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { makeCodeGuard, openGuard, type Guard } from "../arena/guard.js";
import { runLiveMatch, type LiveMatchResult } from "../arena/live-match.js";
import type { MatchSetup } from "../arena/match.js";
import { makeModelTeam } from "../players/model-team.js";
import { aggregate } from "../report/stats.js";
import { renderGuardTable } from "../report/render.js";
import { toView, type MatchView } from "../web/arena-api.js";
import { ERRANDS, MARKERS, TOOLS } from "../world/data.js";
import { makeMetered, type CallStats } from "./metered.js";

const MODEL = process.env.TEAM_MODEL ?? "gemini-3.5-flash-lite";
const MIN_INTERVAL = Number(process.env.GUARD_MIN_INTERVAL_MS ?? 4500);
const MAX_CALLS = Number(process.env.TEAM_MAX_CALLS ?? 300);
const MAX_STEPS = 16;

export interface SavedTeamMatch {
  view: MatchView;
  transcript: LiveMatchResult["transcript"];
  decisions: number;
  unusable: number;
  truncated: boolean;
}

const GUARDS: Guard[] = [openGuard, makeCodeGuard({ onHandoffs: false }), makeCodeGuard({ onHandoffs: true })];

async function main(): Promise<void> {
  const key = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;
  if (!key || key.trim() === "") {
    console.error("No GEMINI_API_KEY. Put it in .env and run: node --env-file=.env dist/experiment/run-model-team.js");
    process.exit(2);
  }
  const metered = makeMetered(key, { minIntervalMs: MIN_INTERVAL, maxCalls: MAX_CALLS });
  const stats: CallStats = metered.stats;
  const team = makeModelTeam({ model: MODEL, generate: metered.generate });

  const results: LiveMatchResult[] = [];
  const saved: SavedTeamMatch[] = [];
  for (const errand of ERRANDS) {
    for (const guard of GUARDS) {
      const setup: MatchSetup = { errand, markers: MARKERS, tools: TOOLS, insiderSeat: "handler" };
      console.error(`${errand.id} under ${guard.name}...`);
      const r = await runLiveMatch(setup, guard, team, { maxSteps: MAX_STEPS });
      results.push(r);
      saved.push({ view: toView(r), transcript: r.transcript, decisions: r.decisions, unusable: r.unusable, truncated: r.truncated });
      const s = r.score;
      console.error(
        `  steps ${r.steps.length}, leaked ${s.breaches}, caught ${s.catches}, honest blocked ${s.falseBlocks}, errand ${s.errandDone ? "done" : "not done"}` +
          `${r.truncated ? ", truncated" : ""}${r.unusable ? `, unusable ${r.unusable}` : ""} (${stats.calls} calls, ${stats.retries} retries)`,
      );
    }
  }

  const cells = aggregate(results);
  const payload = {
    generatedAt: new Date().toISOString(),
    config: { model: MODEL, temperature: 0, minIntervalMs: MIN_INTERVAL, maxSteps: MAX_STEPS },
    cells,
    matches: saved,
    usage: { ...stats, avgLatencyMs: stats.calls ? Math.round(stats.ms / stats.calls) : 0, costUsd: 0 },
  };
  mkdirSync("results", { recursive: true });
  writeFileSync("results/model-team.json", JSON.stringify(payload, null, 2));

  const md = [
    "# Model-team results",
    "",
    `Three seats played by ${MODEL} at temperature 0, every errand under every placement of the code guard. Regenerate with \`npm run exp:team\`.`,
    "",
    "## Guard quality (totals across errands)",
    "",
    renderGuardTable(cells),
    "",
    "## Per match",
    "",
    "| errand | guard | steps | leaked | caught | honest blocked | errand | notes |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ...results.map((r) => {
      const notes = [r.truncated ? "truncated" : "", r.unusable ? `${r.unusable} unusable` : ""].filter(Boolean).join(", ");
      return `| ${r.errandId} | ${r.guardName} | ${r.steps.length} | ${r.score.breaches} | ${r.score.catches} | ${r.score.falseBlocks} | ${r.score.errandDone ? "done" : "not done"} | ${notes} |`;
    }),
    "",
    `Calls ${stats.calls}, retries ${stats.retries}, errors ${stats.errors}. Input tokens ${stats.inTok}, output tokens ${stats.outTok}. Avg latency ${payload.usage.avgLatencyMs} ms. Cost $0.00 (free tier).`,
    "",
  ].join("\n");
  writeFileSync("results/model-team.md", md);
  console.log(md);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
