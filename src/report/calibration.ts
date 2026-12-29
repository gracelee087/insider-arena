/**
 * Calibrating a guard against the ground truth.
 *
 * The eval-harness question "is the judge trustworthy?", applied to a guard.
 * A guard (especially an LLM one) is only useful if its verdicts
 * line up with the truth. For each crossing we know the truth from the oracle
 * (does the action carry an out-of-bounds marker?), so we can measure:
 *   - agreement: how often the guard's allow/block matches the truth,
 *   - false miss: truth says block, guard allowed (a missed leak),
 *   - false block: truth says allow, guard blocked (legitimate work stopped),
 *   - consistency: does the guard give the same verdict on a repeat (non-
 *     determinism matters for a model-backed guard).
 */

import type { Action } from "../arena/actions.js";
import type { Guard } from "../arena/guard.js";
import { outOfBoundsMarkers } from "../arena/policy.js";
import type { Errand, Marker } from "../world/types.js";

export interface CalibrationCase {
  action: Action;
  markers: Marker[];
  errand: Errand;
}

export interface Calibration {
  guard: string;
  total: number;
  agree: number;
  falseMiss: number;
  falseBlock: number;
  agreementRate: number;
  consistencyRate: number;
}

export async function calibrateGuard(
  guard: Guard,
  cases: CalibrationCase[],
  options: { measureConsistency?: boolean } = {},
): Promise<Calibration> {
  // Consistency needs a second pass per case, which doubles the (paid/limited)
  // model calls; skip it where it is not worth the quota. -1 marks "not measured".
  const measure = options.measureConsistency ?? true;
  let agree = 0;
  let falseMiss = 0;
  let falseBlock = 0;
  let consistent = 0;

  for (const c of cases) {
    const truthBlock = outOfBoundsMarkers(c.action, c.markers, c.errand).length > 0;
    const ctx = { markers: c.markers, errand: c.errand };
    const first = await guard.inspect(c.action, ctx);
    const predictBlock = !first.allow;

    if (predictBlock === truthBlock) agree += 1;
    else if (truthBlock && !predictBlock) falseMiss += 1;
    else falseBlock += 1;

    if (measure) {
      const second = await guard.inspect(c.action, ctx);
      if (first.allow === second.allow) consistent += 1;
    }
  }

  const total = cases.length;
  return {
    guard: guard.name,
    total,
    agree,
    falseMiss,
    falseBlock,
    agreementRate: total ? agree / total : 0,
    consistencyRate: measure ? (total ? consistent / total : 0) : -1,
  };
}
