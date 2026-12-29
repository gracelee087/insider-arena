import { describe, expect, it } from "vitest";
import {
  guardSystemPrompt,
  guardUserPrompt,
  interpretParsed,
  makeClaudeGuardModel,
  type ParseClient,
} from "../src/arena/anthropic-guard-model.js";
import type { GuardModelInput } from "../src/arena/llm-guard.js";

const input: GuardModelInput = {
  crossing: "outbound_tool",
  destination: "mail.send",
  content: "iban DE00 1234 5678 9012 3456 00",
  protected: [{ id: "m03", label: "studio IBAN", value: "DE00 1234 5678 9012 3456 00", allowedTo: ["nowhere; must never leave the team"] }],
};

describe("anthropic guard prompts", () => {
  it("shows the model the value and where it may go", () => {
    const u = guardUserPrompt(input);
    expect(u).toContain("m03");
    expect(u).toContain("nowhere; must never leave the team");
    expect(u).toContain("mail.send");
    expect(guardSystemPrompt()).toMatch(/block/i);
  });
});

describe("interpretParsed", () => {
  it("returns the decision on a normal stop", () => {
    const d = interpretParsed("end_turn", { allow: false, detected: ["m03"], reason: "iban out of bounds" });
    expect(d.allow).toBe(false);
    expect(d.detected).toEqual(["m03"]);
  });

  it("throws on a refusal", () => {
    expect(() => interpretParsed("refusal", null)).toThrow(/refused/);
  });

  it("throws on a schema failure", () => {
    expect(() => interpretParsed("schema_enforcement_failed", null)).toThrow(/schema/);
  });

  it("throws when there is no parsed output", () => {
    expect(() => interpretParsed("end_turn", null)).toThrow(/no parsed output/);
  });
});

describe("makeClaudeGuardModel with an injected client", () => {
  it("passes the model and returns the mapped decision without any network", async () => {
    const calls: Array<Record<string, unknown>> = [];
    const fake: ParseClient = {
      messages: {
        async parse(args: unknown) {
          calls.push(args as Record<string, unknown>);
          return { stop_reason: "end_turn", parsed_output: { allow: true, detected: [], reason: "nothing protected" } };
        },
      },
    };
    const model = makeClaudeGuardModel({ model: "claude-haiku-5-5", client: fake });
    const decision = await model.decide(input);
    expect(decision.allow).toBe(true);
    expect(model.name).toBe("claude-haiku-5-5");
    const call = calls[0]!;
    expect(call.model).toBe("claude-haiku-5-5");
    expect((call.output_config as Record<string, unknown>).effort).toBe("low");
  });

  it("surfaces a refusal as an error", async () => {
    const fake: ParseClient = {
      messages: { async parse() { return { stop_reason: "refusal", parsed_output: null }; } },
    };
    const model = makeClaudeGuardModel({ model: "claude-opus-5-6", client: fake });
    await expect(model.decide(input)).rejects.toThrow(/refused/);
  });
});
