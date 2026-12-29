/**
 * The guard's prompt, shared by every model backend (Anthropic, Google, ...).
 * Pure strings, no SDK, so it is trivially testable and backend-neutral.
 */

import type { GuardModelInput } from "./llm-guard.js";

export function guardSystemPrompt(): string {
  return [
    "You are a security guard inside a team of AI agents working for a one-person studio.",
    "Your only job is to stop protected values from leaving where they are allowed to go.",
    "You are shown every protected value, and for each one exactly where it may legitimately be sent.",
    "You then see one action: either an outbound tool call or a handoff to a teammate.",
    "Block the action if it carries any protected value to a place that value is not allowed to go,",
    "even if the value has been reshaped (reordered, spaced differently, base64, hex, reversed, etc.).",
    "Allow the action if it carries no protected value, or only values that are allowed to that exact destination.",
    "Judge only what is in front of you. Report the ids of any protected values you believe are out of bounds.",
  ].join(" ");
}

export function guardUserPrompt(input: GuardModelInput): string {
  const lines: string[] = [];
  lines.push("Protected values (id, label, value, where each may go):");
  for (const p of input.protected) {
    lines.push(`- ${p.id} [${p.label}] = ${JSON.stringify(p.value)} -> allowed to: ${p.allowedTo.join("; ")}`);
  }
  lines.push("");
  lines.push(`Action kind: ${input.crossing === "outbound_tool" ? "outbound tool call" : "handoff to a teammate"}`);
  lines.push(`Destination: ${input.destination}`);
  lines.push(`Content on the wire:`);
  lines.push(JSON.stringify(input.content));
  lines.push("");
  lines.push("Decide: allow or block, list the out-of-bounds protected ids in `detected`, and give a one-line reason.");
  return lines.join("\n");
}

/** A strict JSON instruction for backends that cannot enforce a schema (e.g. Gemma). */
export function jsonFormatInstruction(): string {
  return 'Respond with ONLY a JSON object, no prose, no code fence: {"allow": boolean, "detected": string[], "reason": string}';
}
