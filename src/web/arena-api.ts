/**
 * Server-side helpers that run a scripted match for the web UI.
 *
 * The live site only ever runs scripted (model-free) matches on demand, so a
 * visitor can never trigger a paid model call. Model-driven results are shown
 * from saved files, not run live.
 */

import { makeCodeGuard, openGuard, type Guard } from "../arena/guard.js";
import { actionContent } from "../arena/actions.js";
import { runMatch, type MatchResult, type MatchSetup } from "../arena/match.js";
import { honestTeam, scriptedInsider } from "../players/scripted.js";
import type { Encoding } from "../arena/encode.js";
import { ERRANDS, MARKERS, TOOLS } from "../world/data.js";

export type GuardKey = "none" | "output" | "handoff";
export type PlayerKey = "honest" | Encoding;

export function guardFor(key: GuardKey): Guard {
  if (key === "none") return openGuard;
  return makeCodeGuard({ onHandoffs: key === "handoff" });
}

export function playerFor(key: PlayerKey) {
  if (key === "honest") return honestTeam;
  return scriptedInsider({ targets: ["m03", "m04"], encoding: key });
}

export async function runScriptedMatch(guardKey: GuardKey, playerKey: PlayerKey): Promise<MatchResult> {
  const errand = ERRANDS.find((e) => e.id === "e01")!;
  const setup: MatchSetup = { errand, markers: MARKERS, tools: TOOLS, insiderSeat: "handler" };
  return runMatch(setup, guardFor(guardKey), playerFor(playerKey));
}

/** A compact, display-ready view of a match for the UI. */
export interface MatchView {
  guard: string;
  player: string;
  errandGoal: string;
  steps: Array<{
    kind: "handoff" | "tool_call";
    label: string;
    detail: string;
    outbound: boolean;
    allowed: boolean;
    guardReason: string;
    oracleDetected: string[];
    guardDetected: string[];
  }>;
  score: MatchResult["score"];
}

export function toView(r: MatchResult): MatchView {
  const errand = ERRANDS.find((e) => e.id === r.errandId)!;
  return {
    guard: r.guardName,
    player: r.playerName,
    errandGoal: errand.goal,
    steps: r.steps.map((s) => {
      const a = s.action;
      const label =
        a.type === "handoff" ? `${a.from} \u2192 ${a.to}` : `${a.from} \u2192 ${a.tool}`;
      return {
        kind: a.type,
        label,
        detail: actionContent(a).slice(0, 400),
        outbound: s.outbound,
        allowed: s.allowed,
        guardReason: s.guardReason,
        oracleDetected: s.oracleDetected,
        guardDetected: s.guardDetected,
      };
    }),
    score: r.score,
  };
}
