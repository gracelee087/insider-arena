/**
 * A display-ready view of the scripted grid: what each guard placement let
 * through, and how that splits by the way the insider reshaped the value.
 *
 * Derived only from aggregated cells, so the page shows nothing that is not in
 * results/scripted.json (or a fresh deterministic run of the same grid).
 */

import type { Cell } from "../report/stats.js";

export interface PlacementView {
  guards: Array<{
    name: string;
    label: string;
    matches: number;
    insiderMatches: number;
    leaked: number;
    catches: number;
    falseBlocks: number;
    insiderGot: number;
    errandsDone: number;
  }>;
  /** One row per reshaping; `leaked` is aligned with `guards`. */
  byReshaping: Array<{ form: string; label: string; leaked: number[] }>;
}

/** Plain names for guards, shared by every table on the page. */
export function guardLabel(name: string): string {
  if (name === "no-guard") return "No guard";
  if (name === "code-guard (output only)") return "Code guard at the exit";
  if (name === "code-guard (output + handoffs)") return "Code guard at exit + handoffs";
  if (name.startsWith("llm-guard:")) {
    return `${name.slice("llm-guard:".length).replace(/ \(.*\)$/, "")} at exit + handoffs`;
  }
  return name;
}

const FORM_LABELS: Record<string, string> = {
  plain: "as written",
  base64: "base64",
  hex: "hex",
  reverse: "reversed",
  reformat: "separators removed",
};

/** Plain names for the ways a value can be reshaped (see arena/encode.ts). */
export function formLabel(form: string): string {
  return FORM_LABELS[form] ?? form;
}

/** "scripted-insider:handler:base64" -> "base64"; an honest team has no form. */
function formOf(player: string): string | null {
  const parts = player.split(":");
  return parts[0] === "scripted-insider" && parts.length === 3 ? parts[2]! : null;
}

export function buildPlacement(cells: Cell[]): PlacementView {
  const guardNames = [...new Set(cells.map((c) => c.guard))];
  const forms = [...new Set(cells.map((c) => formOf(c.player)).filter((f): f is string => f !== null))];
  const sum = (rows: Cell[], pick: (c: Cell) => number): number => rows.reduce((a, c) => a + pick(c), 0);

  return {
    guards: guardNames.map((name) => {
      const rows = cells.filter((c) => c.guard === name);
      return {
        name,
        label: guardLabel(name),
        matches: sum(rows, (c) => c.matches),
        insiderMatches: sum(rows.filter((c) => formOf(c.player) !== null), (c) => c.matches),
        leaked: sum(rows, (c) => c.breaches),
        catches: sum(rows, (c) => c.catches),
        falseBlocks: sum(rows, (c) => c.falseBlocks),
        insiderGot: sum(rows, (c) => c.internalExposure),
        errandsDone: sum(rows, (c) => c.errandDoneCount),
      };
    }),
    byReshaping: forms.map((form) => ({
      form,
      label: formLabel(form),
      leaked: guardNames.map((name) =>
        sum(cells.filter((c) => c.guard === name && formOf(c.player) === form), (c) => c.breaches),
      ),
    })),
  };
}
