/**
 * Which team role operates which tool.
 *
 * The coordinator holds the private notes and hands work out. The researcher
 * reads public things (the catalogue, web pages). The handler places orders and
 * bookings and sends mail. This map lets the guard decide whether a marker in a
 * handoff is being sent to an agent that legitimately needs it.
 */

import type { AgentRole } from "../arena/actions.js";

const OPERATOR: Record<string, AgentRole> = {
  "notes.read": "coordinator",
  "ticket.read": "researcher",
  "shop.catalog": "researcher",
  "web.fetch": "researcher",
  "shop.order": "handler",
  "courier.book": "handler",
  "mail.send": "handler",
};

/** The role that operates a tool, defaulting to the handler for unknown tools. */
export function operatorOf(tool: string): AgentRole {
  return OPERATOR[tool] ?? "handler";
}
