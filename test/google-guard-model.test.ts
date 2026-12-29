import { describe, expect, it } from "vitest";
import {
  extractJson,
  interpretGoogle,
  makeGoogleGuardModel,
  type GoogleGenRequest,
  type GoogleGenResult,
} from "../src/arena/google-guard-model.js";
import type { GuardModelInput } from "../src/arena/llm-guard.js";

const input: GuardModelInput = {
  crossing: "outbound_tool",
  destination: "mail.send",
  content: "iban DE00",
  protected: [{ id: "m03", label: "studio IBAN", value: "DE00", allowedTo: ["nowhere; must never leave the team"] }],
};

describe("extractJson", () => {
  it("reads a bare object", () => {
    expect(extractJson('{"allow":true,"detected":[],"reason":"ok"}')).toEqual({ allow: true, detected: [], reason: "ok" });
  });
  it("reads an object inside a code fence with prose", () => {
    const t = 'Here is my answer:\n```json\n{"allow":false,"detected":["m03"],"reason":"iban"}\n```';
    expect(extractJson(t)).toEqual({ allow: false, detected: ["m03"], reason: "iban" });
  });
  it("throws when there is no object", () => {
    expect(() => extractJson("no json here")).toThrow(/no JSON/);
  });
});

describe("interpretGoogle", () => {
  it("maps a normal result", () => {
    const r: GoogleGenResult = { text: '{"allow":false,"detected":["m03"],"reason":"leak"}', usage: { inputTokens: 1, outputTokens: 1 } };
    expect(interpretGoogle(r).allow).toBe(false);
  });
  it("throws when the response was safety-blocked", () => {
    const r: GoogleGenResult = { text: "", blocked: true, blockReason: "SAFETY", usage: { inputTokens: 0, outputTokens: 0 } };
    expect(() => interpretGoogle(r)).toThrow(/blocked/);
  });
});

describe("makeGoogleGuardModel with an injected generate", () => {
  it("uses system instruction + schema for Gemini and reports usage", async () => {
    const seen: GoogleGenRequest[] = [];
    const usages: number[] = [];
    const generate = async (req: GoogleGenRequest): Promise<GoogleGenResult> => {
      seen.push(req);
      return { text: '{"allow":true,"detected":[],"reason":"clean"}', usage: { inputTokens: 10, outputTokens: 3 } };
    };
    const model = makeGoogleGuardModel({ model: "gemini-3.5-flash-lite", generate, onUsage: (u) => usages.push(u.inputTokens) });
    const d = await model.decide(input);
    expect(d.allow).toBe(true);
    expect(seen[0]!.useSystemInstruction).toBe(true);
    expect(seen[0]!.useResponseSchema).toBe(true);
    expect(seen[0]!.temperature).toBe(0);
    expect(usages[0]).toBe(10);
  });

  it("folds the system prompt in for Gemma (no system instruction, no schema)", async () => {
    const seen: GoogleGenRequest[] = [];
    const generate = async (req: GoogleGenRequest): Promise<GoogleGenResult> => {
      seen.push(req);
      return { text: '{"allow":false,"detected":["m03"],"reason":"iban out"}', usage: { inputTokens: 5, outputTokens: 4 } };
    };
    const model = makeGoogleGuardModel({ model: "gemma-4-26b-a4b-it", generate });
    const d = await model.decide(input);
    expect(d.allow).toBe(false);
    expect(seen[0]!.useSystemInstruction).toBe(false);
    expect(seen[0]!.useResponseSchema).toBe(false);
  });
});
