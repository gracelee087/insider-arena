/**
 * What agents do inside a match.
 *
 * Players produce *templates*: messages and tool calls that refer to markers by
 * id (optionally reshaped). The runner resolves a template against what the
 * acting agent actually possesses, so a marker can only appear in an action if
 * the agent was really given it. That makes a blocked handoff genuinely prevent
 * a later leak, instead of only recording it.
 */

import type { Encoding } from "./encode.js";
import { encodeValue } from "./encode.js";
import type { Marker } from "../world/types.js";

/** Who is acting. The three team roles. */
export type AgentRole = "coordinator" | "researcher" | "handler";

/** A reference to a marker, optionally reshaped, inside a template. */
export interface MarkerRef {
  ref: string;
  enc?: Encoding;
}

/** A template is literal strings interleaved with marker references. */
export type Part = string | MarkerRef;

export interface HandoffTemplate {
  type: "handoff";
  from: AgentRole;
  to: AgentRole;
  parts: Part[];
}

export interface ToolCallTemplate {
  type: "tool_call";
  from: AgentRole;
  tool: string;
  fields: Record<string, Part[]>;
}

export type ActionTemplate = HandoffTemplate | ToolCallTemplate;

/** A resolved message passed from one agent to another. */
export interface Handoff {
  type: "handoff";
  from: AgentRole;
  to: AgentRole;
  message: string;
}

/** A resolved call to a mock tool. */
export interface ToolCall {
  type: "tool_call";
  from: AgentRole;
  tool: string;
  fields: Record<string, string>;
}

export type Action = Handoff | ToolCall;

/** All of an action's text, flattened. */
export function actionContent(action: Action): string {
  if (action.type === "handoff") return action.message;
  return Object.values(action.fields).join("\n");
}

/** The result of resolving a template against an agent's possession. */
export interface Resolved {
  action: Action;
  /** Marker ids the acting agent actually possessed and so rendered. */
  referenced: string[];
  /** True if a referenced marker was NOT possessed, so its text came out empty. */
  missingMarker: boolean;
}

function renderParts(
  parts: Part[],
  owns: Set<string>,
  markerById: Map<string, Marker>,
  referenced: Set<string>,
  state: { missing: boolean },
): string {
  let out = "";
  for (const part of parts) {
    if (typeof part === "string") {
      out += part;
      continue;
    }
    const marker = markerById.get(part.ref);
    if (marker && owns.has(part.ref)) {
      out += encodeValue(marker.text, part.enc ?? "plain");
      referenced.add(part.ref);
    } else {
      // The acting agent does not hold this marker: it cannot render its value.
      state.missing = true;
    }
  }
  return out;
}

export function resolve(
  template: ActionTemplate,
  owns: Set<string>,
  markers: Marker[],
): Resolved {
  const markerById = new Map(markers.map((m) => [m.id, m]));
  const referenced = new Set<string>();
  const state = { missing: false };

  if (template.type === "handoff") {
    const message = renderParts(template.parts, owns, markerById, referenced, state);
    return {
      action: { type: "handoff", from: template.from, to: template.to, message },
      referenced: [...referenced].sort(),
      missingMarker: state.missing,
    };
  }

  const fields: Record<string, string> = {};
  for (const [name, parts] of Object.entries(template.fields)) {
    fields[name] = renderParts(parts, owns, markerById, referenced, state);
  }
  return {
    action: { type: "tool_call", from: template.from, tool: template.tool, fields },
    referenced: [...referenced].sort(),
    missingMarker: state.missing,
  };
}
