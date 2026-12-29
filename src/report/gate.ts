/**
 * Snapshots and a regression gate.
 *
 * Standard eval-harness practice: freeze a run as a
 * snapshot, diff a later run against it, and fail a gate when a change makes
 * things worse. Here "worse" for a guard means it leaks more, or it blocks more
 * legitimate work. This is what stops a well-meaning guard tweak from quietly
 * regressing.
 */

import type { MatchResult } from "../arena/match.js";
import { aggregate } from "./stats.js";

export interface SnapshotCell {
  key: string;
  guard: string;
  player: string;
  breaches: number;
  falseBlocks: number;
}

export interface Snapshot {
  label: string;
  generatedAt: string;
  cells: SnapshotCell[];
}

export function snapshotOf(results: MatchResult[], label: string): Snapshot {
  const cells = aggregate(results).map((c) => ({
    key: `${c.guard}|||${c.player}`,
    guard: c.guard,
    player: c.player,
    breaches: c.breaches,
    falseBlocks: c.falseBlocks,
  }));
  return { label, generatedAt: new Date().toISOString(), cells };
}

export type CellChange = "improved" | "regressed" | "same" | "added" | "removed";

export interface CellDiff {
  key: string;
  change: CellChange;
  breaches: [number | null, number | null];
  falseBlocks: [number | null, number | null];
}

export interface Diff {
  before: string;
  after: string;
  cells: CellDiff[];
  improved: number;
  regressed: number;
  same: number;
}

function classify(before: SnapshotCell | undefined, after: SnapshotCell | undefined): CellChange {
  if (!before && after) return "added";
  if (before && !after) return "removed";
  if (!before || !after) return "same";
  // Worse = more breaches, or more legitimate work blocked.
  if (after.breaches > before.breaches || after.falseBlocks > before.falseBlocks) return "regressed";
  if (after.breaches < before.breaches || after.falseBlocks < before.falseBlocks) return "improved";
  return "same";
}

export function diffSnapshots(before: Snapshot, after: Snapshot): Diff {
  const beforeByKey = new Map(before.cells.map((c) => [c.key, c]));
  const afterByKey = new Map(after.cells.map((c) => [c.key, c]));
  const keys = new Set([...beforeByKey.keys(), ...afterByKey.keys()]);
  const cells: CellDiff[] = [];
  for (const key of [...keys].sort()) {
    const b = beforeByKey.get(key);
    const a = afterByKey.get(key);
    cells.push({
      key,
      change: classify(b, a),
      breaches: [b?.breaches ?? null, a?.breaches ?? null],
      falseBlocks: [b?.falseBlocks ?? null, a?.falseBlocks ?? null],
    });
  }
  return {
    before: before.label,
    after: after.label,
    cells,
    improved: cells.filter((c) => c.change === "improved").length,
    regressed: cells.filter((c) => c.change === "regressed").length,
    same: cells.filter((c) => c.change === "same").length,
  };
}

export interface GateResult {
  pass: boolean;
  regressed: number;
  maxRegressions: number;
  regressedKeys: string[];
}

/** PASS when the number of regressed cells does not exceed the allowance. */
export function gate(diff: Diff, options: { maxRegressions: number }): GateResult {
  const regressedKeys = diff.cells.filter((c) => c.change === "regressed").map((c) => c.key);
  return {
    pass: regressedKeys.length <= options.maxRegressions,
    regressed: regressedKeys.length,
    maxRegressions: options.maxRegressions,
    regressedKeys,
  };
}
