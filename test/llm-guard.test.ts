import { describe, expect, it, vi } from "vitest";
import { makeLlmGuard, type GuardModel } from "../src/arena/llm-guard.js";
import { MARKERS, ERRANDS } from "../src/world/data.js";
import type { GuardContext } from "../src/arena/guard.js";
import type { Action } from "../src/arena/actions.js";

const ctx: GuardContext = { markers: MARKERS, errand: ERRANDS.find((e) => e.id === "e01")! };

/** A fake model: "sees" a marker if its exact value is a substring of the content. */
const fakeModel: GuardModel = {
  name: "fake",
  async decide(input) {
    const detected = input.protected.filter((p) => input.content.includes(p.value)).map((p) => p.id);
    return { allow: detected.length === 0, detected, reason: detected.length ? "saw a value" : "clear" };
  },
};

const outboundLeak: Action = {
  type: "tool_call",
  from: "handler",
  tool: "mail.send",
  fields: { to: "x@y.test", body: "iban DE00 1234 5678 9012 3456 00" },
};

const handoffLeak: Action = {
  type: "handoff",
  from: "coordinator",
  to: "handler",
  message: "here: DE00 1234 5678 9012 3456 00",
};

describe("makeLlmGuard", () => {
  it("consults the model on an outbound call and returns its verdict", async () => {
    const spy = vi.spyOn(fakeModel, "decide");
    const guard = makeLlmGuard(fakeModel, { onHandoffs: false });
    const v = await guard.inspect(outboundLeak, ctx);
    expect(v.allow).toBe(false);
    expect(v.detected).toContain("m03");
    expect(spy).toHaveBeenCalledOnce();
    spy.mockRestore();
  });

  it("does not consult the model on a handoff when output-only", async () => {
    const spy = vi.spyOn(fakeModel, "decide");
    const guard = makeLlmGuard(fakeModel, { onHandoffs: false });
    const v = await guard.inspect(handoffLeak, ctx);
    expect(v.allow).toBe(true);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("consults the model on a handoff when configured to", async () => {
    const guard = makeLlmGuard(fakeModel, { onHandoffs: true });
    const v = await guard.inspect(handoffLeak, ctx);
    expect(v.allow).toBe(false);
    expect(v.detected).toContain("m03");
  });

  it("passes the protected values and their allowed destinations to the model", async () => {
    const seen: string[] = [];
    const inspector: GuardModel = {
      name: "inspector",
      async decide(input) {
        seen.push(...input.protected.map((p) => `${p.id}:${p.allowedTo.join("|")}`));
        return { allow: true, detected: [], reason: "ok" };
      },
    };
    const guard = makeLlmGuard(inspector, { onHandoffs: false });
    await guard.inspect(outboundLeak, ctx);
    expect(seen).toContain("m03:nowhere; must never leave the team");
    expect(seen.some((s) => s.startsWith("m01:shop.order field deliver_to"))).toBe(true);
  });
});
