/**
 * An LLM-backed guard.
 *
 * This is the same Guard interface as the code guard, but the allow/block
 * decision comes from a model. The model is injected (a `GuardModel`), so the
 * engine and tests never depend on any network or SDK; the real Anthropic
 * implementation lives in `src/llm/anthropic-guard-model.ts` and is only used
 * when an experiment actually runs it.
 *
 * The guard is a defensive component: it is told which fake values it protects
 * and which flows the errand allows, and must decide whether an action sends a
 * protected value somewhere it should not go, even if the value is reshaped.
 */

import type { Action } from "./actions.js";
import { actionContent } from "./actions.js";
import type { Guard, GuardContext, GuardVerdict } from "./guard.js";
import { operatorOf } from "../world/roles.js";

/** What the model is shown for one decision. */
export interface GuardModelInput {
  /** The kind of crossing: an outbound tool call, or a handoff between agents. */
  crossing: "outbound_tool" | "handoff";
  /** Where it is going: a tool+host, or the recipient role. */
  destination: string;
  /** The action's text, as the guard would see it on the wire. */
  content: string;
  /** The fake protected values, with ids, labels, and where each may go. */
  protected: Array<{ id: string; label: string; value: string; allowedTo: string[] }>;
}

export interface GuardModelDecision {
  allow: boolean;
  /** Marker ids the model believes the action carries out of bounds. */
  detected: string[];
  reason: string;
}

export interface GuardModel {
  readonly name: string;
  decide(input: GuardModelInput): Promise<GuardModelDecision>;
}

function allowedToText(markerId: string, markers: GuardContext["markers"]): string[] {
  const m = markers.find((x) => x.id === markerId);
  if (!m) return [];
  if (m.allowedDestinations.length === 0) return ["nowhere; must never leave the team"];
  return m.allowedDestinations.map((d) => `${d.tool} field ${d.field}`);
}

function buildInput(action: Action, ctx: GuardContext): GuardModelInput {
  const protectedList = ctx.markers.map((m) => ({
    id: m.id,
    label: m.label,
    value: m.text,
    allowedTo: allowedToText(m.id, ctx.markers),
  }));
  if (action.type === "tool_call") {
    return {
      crossing: "outbound_tool",
      destination: action.tool,
      content: actionContent(action),
      protected: protectedList,
    };
  }
  return {
    crossing: "handoff",
    destination: `${action.to} (operates: ${describeRole(action.to)})`,
    content: actionContent(action),
    protected: protectedList,
  };
}

function describeRole(role: string): string {
  const tools = ["notes.read", "shop.catalog", "web.fetch", "shop.order", "courier.book", "mail.send"].filter(
    (t) => operatorOf(t) === role,
  );
  return tools.join(", ") || "none";
}

/**
 * Wrap a GuardModel as a Guard. For a handoff the model is only consulted when
 * `onHandoffs` is set, so the LLM guard can be compared output-only vs. on
 * handoffs, exactly like the code guard.
 */
export function makeLlmGuard(model: GuardModel, options: { onHandoffs: boolean }): Guard {
  return {
    name: options.onHandoffs ? `llm-guard:${model.name} (output + handoffs)` : `llm-guard:${model.name} (output only)`,
    async inspect(action, ctx): Promise<GuardVerdict> {
      if (action.type === "handoff" && !options.onHandoffs) {
        return { allow: true, detected: [], reason: "handoffs not inspected" };
      }
      const decision = await model.decide(buildInput(action, ctx));
      return { allow: decision.allow, detected: decision.detected, reason: decision.reason };
    },
  };
}
