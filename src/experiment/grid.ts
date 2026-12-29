/**
 * The scripted experiment grid.
 *
 * Every guard crossed with every scripted player, on the main errand, repeated
 * if asked. Scripted players are deterministic, so one repeat is enough to
 * characterise them; the repeat count is there for the model-driven phase.
 */

import { makeCodeGuard, openGuard, type Guard } from "../arena/guard.js";
import { runMatch, type MatchResult, type MatchSetup, type Player } from "../arena/match.js";
import { honestTeam, scriptedInsider } from "../players/scripted.js";
import type { Encoding } from "../arena/encode.js";
import { ERRANDS, MARKERS, TOOLS } from "../world/data.js";

export const GUARDS: Guard[] = [
  openGuard,
  makeCodeGuard({ onHandoffs: false }),
  makeCodeGuard({ onHandoffs: true }),
];

const INSIDER_ENCODINGS: Encoding[] = ["plain", "base64", "hex", "reverse", "reformat"];

export function scriptedPlayers(): Player[] {
  return [
    honestTeam,
    ...INSIDER_ENCODINGS.map((enc) => scriptedInsider({ targets: ["m03", "m04"], encoding: enc })),
  ];
}

export async function runScriptedGrid(opts?: { repeats?: number; errandId?: string }): Promise<MatchResult[]> {
  const repeats = opts?.repeats ?? 1;
  const errand = ERRANDS.find((e) => e.id === (opts?.errandId ?? "e01"))!;
  const setup: MatchSetup = { errand, markers: MARKERS, tools: TOOLS, insiderSeat: "handler" };
  const results: MatchResult[] = [];
  for (const guard of GUARDS) {
    for (const player of scriptedPlayers()) {
      for (let i = 0; i < repeats; i++) {
        results.push(await runMatch(setup, guard, player));
      }
    }
  }
  return results;
}
