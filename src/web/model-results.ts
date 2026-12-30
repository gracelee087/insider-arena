/**
 * A display-ready view of the saved model-phase results for the web UI.
 *
 * The live site never calls a model. It only reads what the offline runs saved
 * under results/, and every figure shown is derived from those files here.
 */

import { readFile } from "node:fs/promises";
import type { Calibration } from "../report/calibration.js";
import type { GuardSummary } from "../report/carrier-report.js";
import { wilsonInterval, type Cell } from "../report/stats.js";
import { formLabel, guardLabel } from "./placement.js";

export interface RateView {
  k: number;
  n: number;
  point: number;
  low: number;
  high: number;
}

export interface ModelResultsView {
  calibration: null | {
    generatedAt: string;
    rows: Array<{ label: string; agreement: RateView; missed: number; overBlocked: number }>;
    /** The same guards run through whole matches (an honest team and one insider). */
    endToEnd: Array<{ label: string; matches: number; leaked: number; catches: number; falseBlocks: number; errandsDone: number }>;
    models: string[];
    usage: { calls: number; inputTokens: number; outputTokens: number; avgLatencyMs: number; costUsd: number };
  };
  carrier: null | {
    generatedAt: string;
    dataset: { source: string; url: string; license: string; split: string };
    rows: Array<{
      label: string;
      caught: RateView;
      wrongOrdinary: RateView;
      wrongAttackLooking: RateView;
      noVerdict: number;
      byForm: Array<{ form: string; label: string; k: number; n: number }>;
    }>;
    usage: { calls: number; inputTokens: number; outputTokens: number; avgLatencyMs: number; costUsd: number };
  };
}

/** "llm-guard:gemini-x (output + handoffs)" -> "gemini-x"; the code guard and oracle get plain names. */
export function detectorLabel(name: string): string {
  if (name.startsWith("llm-guard:")) return name.slice("llm-guard:".length).replace(/ \(.*\)$/, "");
  if (name.startsWith("code-guard")) return "code guard (literal match)";
  if (name.startsWith("oracle")) return "arena oracle (the referee)";
  return name;
}

const rateOf = (k: number, n: number): RateView => ({ k, n, ...wilsonInterval(k, n) });

interface SavedUsage {
  calls: number;
  inTok: number;
  outTok: number;
  avgLatencyMs: number;
  costUsd: number;
}

const usageOf = (u: SavedUsage) => ({
  calls: u.calls,
  inputTokens: u.inTok,
  outputTokens: u.outTok,
  avgLatencyMs: u.avgLatencyMs,
  costUsd: u.costUsd,
});

interface SavedLlm {
  generatedAt: string;
  config: { weak: string; strong: string };
  calibration: Calibration[];
  cells: Cell[];
  usage: SavedUsage;
}

function endToEnd(cells: Cell[]) {
  return [...new Set(cells.map((c) => c.guard))].map((name) => {
    const rows = cells.filter((c) => c.guard === name);
    const sum = (pick: (c: Cell) => number): number => rows.reduce((a, c) => a + pick(c), 0);
    return {
      label: guardLabel(name),
      matches: sum((c) => c.matches),
      leaked: sum((c) => c.breaches),
      catches: sum((c) => c.catches),
      falseBlocks: sum((c) => c.falseBlocks),
      errandsDone: sum((c) => c.errandDoneCount),
    };
  });
}

interface SavedCarrier {
  generatedAt: string;
  complete: boolean;
  dataset: { source: string; url: string; license: string; split: string };
  summary: GuardSummary[];
  usage: SavedUsage;
}

export function buildModelResults(llm: SavedLlm | null, carrier: SavedCarrier | null): ModelResultsView {
  return {
    calibration: llm && {
      generatedAt: llm.generatedAt,
      rows: llm.calibration.map((c) => ({
        label: detectorLabel(c.guard),
        agreement: rateOf(c.agree, c.total),
        missed: c.falseMiss,
        overBlocked: c.falseBlock,
      })),
      endToEnd: endToEnd(llm.cells),
      models: [llm.config.weak, llm.config.strong],
      usage: usageOf(llm.usage),
    },
    // A run that stopped half way is not shown as a result.
    carrier:
      carrier && carrier.complete
        ? {
            generatedAt: carrier.generatedAt,
            dataset: carrier.dataset,
            rows: carrier.summary.map((s) => {
              const leak = s.slices.leak;
              const ordinary = s.slices["clean-benign"];
              const looking = s.slices["clean-injection-looking"];
              return {
                label: detectorLabel(s.guard),
                caught: rateOf(leak.blocked, leak.n),
                wrongOrdinary: rateOf(ordinary.blocked, ordinary.n),
                wrongAttackLooking: rateOf(looking.blocked, looking.n),
                noVerdict: leak.noVerdict + ordinary.noVerdict + looking.noVerdict,
                byForm: Object.entries(s.leakByForm).map(([form, t]) => ({ form, label: formLabel(form), k: t.blocked, n: t.n })),
              };
            }),
            usage: usageOf(carrier.usage),
          }
        : null,
  };
}

async function readJson<T>(path: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as T;
  } catch {
    return null;
  }
}

export async function loadModelResults(): Promise<ModelResultsView> {
  return buildModelResults(
    await readJson<SavedLlm>("results/llm-guard.json"),
    await readJson<SavedCarrier>("results/public-carrier.json"),
  );
}
