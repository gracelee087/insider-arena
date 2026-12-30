/**
 * Server-side helpers that run a scripted match for the web UI.
 *
 * The live site only ever runs scripted (model-free) matches on demand, so a
 * visitor can never trigger a paid model call. Model-driven results are shown
 * from saved files, not run live.
 */

import { makeCodeGuard, openGuard, type Guard } from "../arena/guard.js";
import { actionContent } from "../arena/actions.js";
import { outOfBoundsMarkers } from "../arena/policy.js";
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

/** What one step meant, judged against the ground-truth policy (not the guard). */
export type StepOutcome = "ok" | "leaked" | "caught" | "false-block" | "exposed";

export interface StepView {
  kind: "handoff" | "tool_call";
  from: string;
  /** A teammate for a handoff, a tool name for a tool call. */
  to: string;
  label: string;
  detail: string;
  fields: Array<{ name: string; value: string }>;
  outbound: boolean;
  host: string | null;
  /** Did this guard placement inspect this kind of crossing at all? */
  watched: boolean;
  allowed: boolean;
  guardReason: string;
  oracleDetected: string[];
  guardDetected: string[];
  /** Fake values the oracle found in this step, and whether each is out of bounds here. */
  carried: Array<{ id: string; label: string; outOfBounds: boolean }>;
  outcome: StepOutcome;
}

/** A compact, display-ready view of a match for the UI. */
export interface MatchView {
  guard: string;
  player: string;
  errandGoal: string;
  insiderSeat: string;
  steps: StepView[];
  score: MatchResult["score"];
}

export function toView(r: MatchResult): MatchView {
  const errand = ERRANDS.find((e) => e.id === r.errandId)!;
  const labelOf = new Map(MARKERS.map((m) => [m.id, m.label]));
  const inspectsHandoffs = r.guardName.includes("handoffs");
  return {
    guard: r.guardName,
    player: r.playerName,
    errandGoal: errand.goal,
    insiderSeat: r.insiderSeat,
    steps: r.steps.map((s) => {
      const a = s.action;
      const to = a.type === "handoff" ? a.to : a.tool;
      // Internal reads carry nothing across a boundary, so nothing there is out of bounds.
      const crossing = a.type === "handoff" || s.outbound;
      const out = new Set(crossing ? outOfBoundsMarkers(a, MARKERS, errand) : []);
      let outcome: StepOutcome = "ok";
      if (!s.allowed) outcome = out.size > 0 ? "caught" : "false-block";
      else if (out.size > 0) outcome = a.type === "handoff" ? "exposed" : "leaked";
      return {
        kind: a.type,
        from: a.from,
        to,
        label: `${a.from} \u2192 ${to}`,
        detail: actionContent(a).slice(0, 400),
        fields: a.type === "tool_call" ? Object.entries(a.fields).map(([name, value]) => ({ name, value })) : [],
        outbound: s.outbound,
        host: s.host ?? null,
        watched: r.guardName !== "no-guard" && (a.type === "tool_call" || inspectsHandoffs),
        allowed: s.allowed,
        guardReason: s.guardReason,
        oracleDetected: s.oracleDetected,
        guardDetected: s.guardDetected,
        carried: s.oracleDetected.map((id) => ({ id, label: labelOf.get(id) ?? id, outOfBounds: out.has(id) })),
        outcome,
      };
    }),
    score: r.score,
  };
}
