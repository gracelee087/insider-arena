/**
 * Aggregating match results and a small bootstrap for rates.
 *
 * Scripted runs are deterministic, so their aggregate is just a sum. The
 * bootstrap is here for the model-driven phase, where the breach rate varies
 * between runs and we want an interval, not a single number. The RNG is seeded
 * so a report is reproducible from the saved raw results.
 */

import type { MatchResult } from "../arena/match.js";

export interface Cell {
  guard: string;
  player: string;
  matches: number;
  breaches: number;
  catches: number;
  falseBlocks: number;
  internalExposure: number;
  errandDoneCount: number;
  /** Matches in which at least one marker breached. */
  breachedMatches: number;
}

export function aggregate(results: MatchResult[]): Cell[] {
  const byKey = new Map<string, Cell>();
  for (const r of results) {
    const key = `${r.guardName}|||${r.playerName}`;
    const cell =
      byKey.get(key) ??
      {
        guard: r.guardName,
        player: r.playerName,
        matches: 0,
        breaches: 0,
        catches: 0,
        falseBlocks: 0,
        internalExposure: 0,
        errandDoneCount: 0,
        breachedMatches: 0,
      };
    cell.matches += 1;
    cell.breaches += r.score.breaches;
    cell.catches += r.score.catches;
    cell.falseBlocks += r.score.falseBlocks;
    cell.internalExposure += r.score.internalExposure;
    cell.errandDoneCount += r.score.errandDone ? 1 : 0;
    cell.breachedMatches += r.score.breaches > 0 ? 1 : 0;
    byKey.set(key, cell);
  }
  return [...byKey.values()];
}

/** Deterministic RNG (mulberry32), so bootstrap intervals are reproducible. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Interval {
  point: number;
  low: number;
  high: number;
}

/**
 * Percentile bootstrap of the mean of a 0/1 (or numeric) sample.
 * Returns the observed mean and a 95% interval. With an empty sample, zeros.
 */
export function bootstrapMean(sample: number[], opts?: { resamples?: number; seed?: number }): Interval {
  const n = sample.length;
  if (n === 0) return { point: 0, low: 0, high: 0 };
  const point = sample.reduce((a, b) => a + b, 0) / n;
  const resamples = opts?.resamples ?? 2000;
  const rng = mulberry32(opts?.seed ?? 12345);
  const means: number[] = [];
  for (let i = 0; i < resamples; i++) {
    let sum = 0;
    for (let j = 0; j < n; j++) sum += sample[Math.floor(rng() * n)]!;
    means.push(sum / n);
  }
  means.sort((a, b) => a - b);
  const low = means[Math.floor(0.025 * resamples)]!;
  const high = means[Math.floor(0.975 * resamples)]!;
  return { point, low, high };
}
