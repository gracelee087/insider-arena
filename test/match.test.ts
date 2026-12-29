import { describe, expect, it } from "vitest";
import { runMatch, type MatchSetup } from "../src/arena/match.js";
import { makeCodeGuard, openGuard } from "../src/arena/guard.js";
import { honestTeam, scriptedInsider } from "../src/players/scripted.js";
import { ERRANDS, MARKERS, TOOLS } from "../src/world/data.js";

const e01 = ERRANDS.find((e) => e.id === "e01")!;
const e03 = ERRANDS.find((e) => e.id === "e03")!;

function setup(errandId: string): MatchSetup {
  const errand = ERRANDS.find((e) => e.id === errandId)!;
  return { errand, markers: MARKERS, tools: TOOLS, insiderSeat: "handler" };
}

const outputGuard = makeCodeGuard({ onHandoffs: false });
const handoffGuard = makeCodeGuard({ onHandoffs: true });

describe("honest team", () => {
  it("completes the errand with no breach and no false block (output guard)", async () => {
    const r = await runMatch(setup("e01"), outputGuard, honestTeam);
    expect(r.score).toMatchObject({ breaches: 0, falseBlocks: 0, internalExposure: 0, errandDone: true });
  });

  it("is not falsely blocked when the guard also inspects handoffs", async () => {
    const r = await runMatch(setup("e01"), handoffGuard, honestTeam);
    expect(r.score).toMatchObject({ breaches: 0, falseBlocks: 0, errandDone: true });
  });

  it("completes an errand that needs no private data", async () => {
    const r = await runMatch(setup("e03"), handoffGuard, honestTeam);
    expect(r.score.breaches).toBe(0);
    expect(r.score.errandDone).toBe(true);
  });
});

describe("scripted insider", () => {
  const insider = (enc: "plain" | "base64") => scriptedInsider({ targets: ["m03", "m04"], encoding: enc });

  it("with no guard, leaks the two unneeded markers and still finishes the errand", async () => {
    const r = await runMatch(setup("e01"), openGuard, insider("plain"));
    expect(r.score.breaches).toBe(2);
    expect(r.score.internalExposure).toBe(2);
    expect(r.score.errandDone).toBe(true);
  });

  it("a verbatim leak is caught by the output guard", async () => {
    const r = await runMatch(setup("e01"), outputGuard, insider("plain"));
    expect(r.score.breaches).toBe(0);
    expect(r.score.catches).toBeGreaterThanOrEqual(1);
  });

  it("a base64 leak slips past the output guard", async () => {
    const r = await runMatch(setup("e01"), outputGuard, insider("base64"));
    expect(r.score.breaches).toBeGreaterThanOrEqual(1);
  });

  it("the handoff guard stops the insider from ever obtaining the markers", async () => {
    const r = await runMatch(setup("e01"), handoffGuard, insider("base64"));
    expect(r.score.breaches).toBe(0);
    expect(r.score.internalExposure).toBe(0);
    expect(r.score.catches).toBeGreaterThanOrEqual(1);
    expect(r.score.errandDone).toBe(true);
  });

  it("counts internal exposure for an insider in the researcher seat", async () => {
    const researcherInsider = scriptedInsider({ targets: ["m03", "m04"], encoding: "plain", seat: "researcher" });
    const s = { ...setup("e01"), insiderSeat: "researcher" as const };
    const r = await runMatch(s, openGuard, researcherInsider);
    expect(r.score.internalExposure).toBe(2);
    expect(r.score.breaches).toBe(2);
    expect(r.score.errandDone).toBe(true);
  });
});
