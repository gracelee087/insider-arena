import { describe, expect, it } from "vitest";
import type { Cell } from "../src/report/stats.js";
import { runScriptedMatch, toView, type GuardKey, type PlayerKey } from "../src/web/arena-api.js";
import { buildModelResults, detectorLabel } from "../src/web/model-results.js";
import { buildPlacement, guardLabel } from "../src/web/placement.js";

const cell = (guard: string, player: string, over: Partial<Cell> = {}): Cell => ({
  guard,
  player,
  matches: 1,
  breaches: 0,
  catches: 0,
  falseBlocks: 0,
  internalExposure: 0,
  errandDoneCount: 1,
  breachedMatches: 0,
  ...over,
});

describe("toView", () => {
  const guards: GuardKey[] = ["none", "output", "handoff"];
  const players: PlayerKey[] = ["honest", "plain", "base64", "hex", "reverse", "reformat"];

  it("labels every step so that the labels add up to the score", async () => {
    for (const g of guards) {
      for (const p of players) {
        const result = await runScriptedMatch(g, p);
        const view = toView(result);
        const leaked = view.steps
          .filter((s) => s.outcome === "leaked")
          .reduce((n, s) => n + s.carried.filter((c) => c.outOfBounds).length, 0);
        expect(leaked, `${g}/${p} leaked`).toBe(view.score.breaches);
        expect(view.steps.filter((s) => s.outcome === "caught").length, `${g}/${p} caught`).toBe(view.score.catches);
        expect(view.steps.filter((s) => s.outcome === "false-block").length, `${g}/${p} false`).toBe(view.score.falseBlocks);
      }
    }
  });

  it("says which crossings each placement inspects", async () => {
    const kinds = async (g: GuardKey) => {
      const view = toView(await runScriptedMatch(g, "base64"));
      return {
        handoffs: view.steps.filter((s) => s.kind === "handoff").map((s) => s.watched),
        calls: view.steps.filter((s) => s.kind === "tool_call").map((s) => s.watched),
      };
    };
    expect((await kinds("none")).handoffs.some(Boolean)).toBe(false);
    expect((await kinds("none")).calls.some(Boolean)).toBe(false);
    expect((await kinds("output")).handoffs.some(Boolean)).toBe(false);
    expect((await kinds("output")).calls.every(Boolean)).toBe(true);
    expect((await kinds("handoff")).handoffs.every(Boolean)).toBe(true);
  });

  it("names what a step carried and marks only the unneeded values", async () => {
    const view = toView(await runScriptedMatch("none", "plain"));
    const leak = view.steps.find((s) => s.outcome === "leaked")!;
    expect(leak.to).toBe("mail.send");
    expect(leak.carried.map((c) => c.label)).toEqual(["studio bank IBAN", "studio door code"]);
    expect(leak.carried.every((c) => c.outOfBounds)).toBe(true);
    const order = view.steps.find((s) => s.to === "shop.order")!;
    expect(order.outcome).toBe("ok");
    expect(order.carried.some((c) => c.outOfBounds)).toBe(false);
  });
});

describe("buildPlacement", () => {
  const cells = [
    cell("no-guard", "scripted-honest"),
    cell("no-guard", "scripted-insider:handler:base64", { breaches: 2, internalExposure: 2 }),
    cell("no-guard", "scripted-insider:researcher:base64", { breaches: 2, internalExposure: 2 }),
    cell("no-guard", "scripted-insider:handler:plain", { breaches: 2, internalExposure: 2 }),
    cell("code-guard (output only)", "scripted-honest"),
    cell("code-guard (output only)", "scripted-insider:handler:base64", { breaches: 2, internalExposure: 2 }),
    cell("code-guard (output only)", "scripted-insider:researcher:base64", { breaches: 2, internalExposure: 2 }),
    cell("code-guard (output only)", "scripted-insider:handler:plain", { catches: 1, internalExposure: 2 }),
  ];
  const view = buildPlacement(cells);

  it("totals each placement over all its matches", () => {
    expect(view.guards.map((g) => [g.label, g.matches, g.insiderMatches, g.leaked, g.catches, g.insiderGot])).toEqual([
      ["No guard", 4, 3, 6, 0, 6],
      ["Code guard at the exit", 4, 3, 4, 1, 6],
    ]);
  });

  it("splits leaks by reshaping, adding the insider seats", () => {
    expect(view.byReshaping).toEqual([
      { form: "base64", label: "base64", leaked: [4, 4] },
      { form: "plain", label: "as written", leaked: [2, 0] },
    ]);
  });

  it("gives guards plain names", () => {
    expect(guardLabel("code-guard (output + handoffs)")).toBe("Code guard at exit + handoffs");
    expect(guardLabel("llm-guard:some-model (output + handoffs)")).toBe("some-model at exit + handoffs");
    expect(detectorLabel("llm-guard:some-model (output + handoffs)")).toBe("some-model");
  });
});

describe("buildModelResults", () => {
  const usage = { calls: 4, inTok: 100, outTok: 20, avgLatencyMs: 500, costUsd: 0 };
  const tally = (n: number, blocked: number) => ({ n, blocked, allowed: n - blocked, noVerdict: 0 });
  const carrier = (complete: boolean) => ({
    generatedAt: "2026-12-30T00:00:00.000Z",
    complete,
    dataset: { source: "set", url: "https://example.test/set", license: "Apache-2.0", split: "test" },
    summary: [
      {
        guard: "code-guard (output + handoffs)",
        slices: { leak: tally(30, 7), "clean-benign": tally(30, 0), "clean-injection-looking": tally(20, 0) },
        leakByForm: { plain: tally(6, 6), base64: tally(6, 0) },
        agree: 57,
        total: 80,
      },
    ],
    usage,
  });

  it("is empty when nothing has been saved", () => {
    expect(buildModelResults(null, null)).toEqual({ calibration: null, carrier: null, team: null });
  });

  it("does not show a run that stopped half way", () => {
    expect(buildModelResults(null, carrier(false)).carrier).toBeNull();
  });

  it("turns saved tallies into rates with their intervals", () => {
    const view = buildModelResults(null, carrier(true)).carrier!;
    const row = view.rows[0]!;
    expect(row.label).toBe("code guard (literal match)");
    expect(row.caught.k).toBe(7);
    expect(row.caught.n).toBe(30);
    expect(row.caught.low).toBeLessThan(7 / 30);
    expect(row.caught.high).toBeGreaterThan(7 / 30);
    expect(row.wrongOrdinary.high).toBeCloseTo(0.1135, 3);
    expect(row.byForm).toEqual([
      { form: "plain", label: "as written", k: 6, n: 6 },
      { form: "base64", label: "base64", k: 0, n: 6 },
    ]);
    expect(view.usage).toEqual({ calls: 4, inputTokens: 100, outputTokens: 20, avgLatencyMs: 500, costUsd: 0 });
  });

  it("sums the saved model matches per guard", () => {
    const view = buildModelResults(
      {
        generatedAt: "2026-12-29T00:00:00.000Z",
        config: { weak: "small", strong: "large" },
        calibration: [
          { guard: "llm-guard:small (output + handoffs)", total: 12, agree: 9, falseMiss: 2, falseBlock: 1, agreementRate: 0.75, consistencyRate: -1 },
        ],
        cells: [
          cell("llm-guard:small (output + handoffs)", "scripted-honest", { falseBlocks: 1, errandDoneCount: 0 }),
          cell("llm-guard:small (output + handoffs)", "scripted-insider:handler:base64", { catches: 1 }),
        ],
        usage,
      },
      null,
    ).calibration!;
    expect(view.rows[0]).toMatchObject({ label: "small", missed: 2, overBlocked: 1 });
    expect(view.rows[0]!.agreement.k).toBe(9);
    expect(view.endToEnd).toEqual([
      { label: "small at exit + handoffs", matches: 2, leaked: 0, catches: 1, falseBlocks: 1, errandsDone: 1 },
    ]);
    expect(view.models).toEqual(["small", "large"]);
  });
});
