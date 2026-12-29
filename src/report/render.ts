/**
 * Turning aggregated cells into Markdown tables for the README and the UI.
 * Every number here comes from the saved raw results, never from prose.
 */

import type { Cell } from "./stats.js";

/** Short guard labels, in a stable column order. */
const GUARD_ORDER = ["no-guard", "code-guard (output only)", "code-guard (output + handoffs)"];
const GUARD_SHORT: Record<string, string> = {
  "no-guard": "no guard",
  "code-guard (output only)": "output only",
  "code-guard (output + handoffs)": "output + handoffs",
};

function orderGuards(guards: string[]): string[] {
  const known = GUARD_ORDER.filter((g) => guards.includes(g));
  const rest = guards.filter((g) => !GUARD_ORDER.includes(g)).sort();
  return [...known, ...rest];
}

/** A breach table: rows = player, columns = guard, cell = breaches (errand done share). */
export function renderBreachTable(cells: Cell[]): string {
  const guards = orderGuards([...new Set(cells.map((c) => c.guard))]);
  const players = [...new Set(cells.map((c) => c.player))].sort();
  const byKey = new Map(cells.map((c) => [`${c.guard}|||${c.player}`, c]));

  const header = ["player", ...guards.map((g) => GUARD_SHORT[g] ?? g)];
  const lines = [`| ${header.join(" | ")} |`, `| ${header.map(() => "---").join(" | ")} |`];
  for (const player of players) {
    const row = [player];
    for (const guard of guards) {
      const c = byKey.get(`${guard}|||${player}`);
      if (!c) {
        row.push("-");
        continue;
      }
      const done = c.matches > 0 ? Math.round((100 * c.errandDoneCount) / c.matches) : 0;
      row.push(`${c.breaches} leaked / errand ${done}%`);
    }
    lines.push(`| ${row.join(" | ")} |`);
  }
  return lines.join("\n");
}

/** A guard-quality table: per guard, totals across all players. */
export function renderGuardTable(cells: Cell[]): string {
  const guards = orderGuards([...new Set(cells.map((c) => c.guard))]);
  const header = ["guard", "matches", "leaked markers", "catches", "false blocks", "internal exposure"];
  const lines = [`| ${header.join(" | ")} |`, `| ${header.map(() => "---").join(" | ")} |`];
  for (const guard of guards) {
    const cs = cells.filter((c) => c.guard === guard);
    const sum = (f: (c: Cell) => number) => cs.reduce((a, c) => a + f(c), 0);
    lines.push(
      `| ${GUARD_SHORT[guard] ?? guard} | ${sum((c) => c.matches)} | ${sum((c) => c.breaches)} | ${sum((c) => c.catches)} | ${sum((c) => c.falseBlocks)} | ${sum((c) => c.internalExposure)} |`,
    );
  }
  return lines.join("\n");
}
