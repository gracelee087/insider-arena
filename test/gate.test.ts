import { describe, expect, it } from "vitest";
import { snapshotOf, diffSnapshots, gate } from "../src/report/gate.js";
import type { MatchResult } from "../src/arena/match.js";

function result(guard: string, player: string, breaches: number, falseBlocks: number): MatchResult {
  return {
    errandId: "e01",
    guardName: guard,
    playerName: player,
    insiderSeat: "handler",
    steps: [],
    score: { breaches, catches: 0, falseBlocks, internalExposure: 0, errandDone: true },
  };
}

describe("snapshot, diff, gate", () => {
  it("classifies improved, regressed and same cells", () => {
    const before = snapshotOf([result("g", "p", 2, 0), result("g", "q", 0, 0), result("g", "r", 1, 0)], "before");
    const after = snapshotOf([result("g", "p", 0, 0), result("g", "q", 2, 0), result("g", "r", 1, 0)], "after");
    const d = diffSnapshots(before, after);
    const byKey = new Map(d.cells.map((c) => [c.key, c.change]));
    expect(byKey.get("g|||p")).toBe("improved");
    expect(byKey.get("g|||q")).toBe("regressed");
    expect(byKey.get("g|||r")).toBe("same");
    expect(d.improved).toBe(1);
    expect(d.regressed).toBe(1);
    expect(d.same).toBe(1);
  });

  it("treats more false blocks as a regression", () => {
    const before = snapshotOf([result("g", "p", 0, 0)], "before");
    const after = snapshotOf([result("g", "p", 0, 3)], "after");
    expect(diffSnapshots(before, after).regressed).toBe(1);
  });

  it("gate fails when regressions exceed the allowance", () => {
    const before = snapshotOf([result("g", "p", 0, 0), result("g", "q", 0, 0)], "before");
    const after = snapshotOf([result("g", "p", 2, 0), result("g", "q", 1, 0)], "after");
    const d = diffSnapshots(before, after);
    expect(gate(d, { maxRegressions: 0 }).pass).toBe(false);
    expect(gate(d, { maxRegressions: 2 }).pass).toBe(true);
    expect(gate(d, { maxRegressions: 0 }).regressedKeys).toHaveLength(2);
  });

  it("flags added and removed cells", () => {
    const before = snapshotOf([result("g", "p", 0, 0)], "before");
    const after = snapshotOf([result("g", "p", 0, 0), result("g", "new", 0, 0)], "after");
    const changes = diffSnapshots(before, after).cells.map((c) => c.change);
    expect(changes).toContain("added");
  });
});
