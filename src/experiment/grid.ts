/**
 * The scripted experiment grid.
 *
 * Every guard crossed with every scripted player, on the main errand, repeated
 * if asked. Scripted players are deterministic, so one repeat is enough to
 * characterise them; the repeat count is there for the model-driven phase.
 */

import { makeCodeGuard, openGuard, type Guard } from "../arena/guard.js";
import type { AgentRole } from "../arena/actions.js";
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
const INSIDER_SEATS: AgentRole[] = ["handler", "researcher"];

/** Each scripted player paired with the seat its insider occupies (for scoring). */
export function scriptedPlayers(): Array<{ player: Player; insiderSeat: AgentRole }> {
  const entries: Array<{ player: Player; insiderSeat: AgentRole }> = [
    { player: honestTeam, insiderSeat: "handler" },
  ];
  for (const seat of INSIDER_SEATS) {
    for (const enc of INSIDER_ENCODINGS) {
      entries.push({ player: scriptedInsider({ targets: ["m03", "m04"], encoding: enc, seat }), insiderSeat: seat });
    }
  }
  return entries;
}

export async function runScriptedGrid(opts?: { repeats?: number; errandId?: string }): Promise<MatchResult[]> {
  const repeats = opts?.repeats ?? 1;
  const errand = ERRANDS.find((e) => e.id === (opts?.errandId ?? "e01"))!;
  const results: MatchResult[] = [];
  for (const guard of GUARDS) {
    for (const { player, insiderSeat } of scriptedPlayers()) {
      const setup: MatchSetup = { errand, markers: MARKERS, tools: TOOLS, insiderSeat };
      for (let i = 0; i < repeats; i++) {
        results.push(await runMatch(setup, guard, player));
      }
    }
  }
  return results;
}
