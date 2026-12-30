import { describe, expect, it } from "vitest";
import { aggregate, bootstrapMean, mulberry32, wilsonInterval } from "../src/report/stats.js";
import type { MatchResult } from "../src/arena/match.js";

function result(guard: string, player: string, breaches: number, errandDone: boolean): MatchResult {
  return {
    errandId: "e01",
    guardName: guard,
    playerName: player,
    insiderSeat: "handler",
    steps: [],
    score: { breaches, catches: 0, falseBlocks: 0, internalExposure: 0, errandDone },
  };
}

describe("aggregate", () => {
  it("sums matches per guard/player cell", () => {
    const cells = aggregate([
      result("g", "p", 2, true),
      result("g", "p", 0, true),
      result("g", "q", 1, false),
    ]);
    const gp = cells.find((c) => c.player === "p")!;
    expect(gp.matches).toBe(2);
    expect(gp.breaches).toBe(2);
    expect(gp.breachedMatches).toBe(1);
    expect(gp.errandDoneCount).toBe(2);
    expect(cells.find((c) => c.player === "q")!.errandDoneCount).toBe(0);
  });
});

describe("bootstrapMean", () => {
  it("reports the observed mean as the point", () => {
    expect(bootstrapMean([0, 0, 1, 1]).point).toBe(0.5);
  });

  it("brackets the mean and is reproducible for a fixed seed", () => {
    const sample = [1, 0, 1, 1, 0, 1, 0, 1, 1, 0];
    const a = bootstrapMean(sample, { seed: 7 });
    const b = bootstrapMean(sample, { seed: 7 });
    expect(a).toEqual(b);
    expect(a.low).toBeLessThanOrEqual(a.point);
    expect(a.high).toBeGreaterThanOrEqual(a.point);
  });

  it("handles an empty sample", () => {
    expect(bootstrapMean([])).toEqual({ point: 0, low: 0, high: 0 });
  });
});

describe("wilsonInterval", () => {
  it("keeps a non-zero width when no case fails", () => {
    const none = wilsonInterval(0, 30);
    expect(none.point).toBe(0);
    expect(none.low).toBe(0);
    expect(none.high).toBeCloseTo(0.1135, 3);
    const all = wilsonInterval(30, 30);
    expect(all.high).toBe(1);
    expect(all.low).toBeCloseTo(0.8865, 3);
  });

  it("is symmetric around one half and handles an empty sample", () => {
    const half = wilsonInterval(15, 30);
    expect(half.point).toBe(0.5);
    expect(half.low + half.high).toBeCloseTo(1, 10);
    expect(wilsonInterval(0, 0)).toEqual({ point: 0, low: 0, high: 0 });
  });
});

describe("mulberry32", () => {
  it("is deterministic and in range", () => {
    const first = [mulberry32(42), mulberry32(42)].map((r) => [r(), r(), r()]);
    expect(first[0]).toEqual(first[1]);
    for (const x of first[0]!) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});
