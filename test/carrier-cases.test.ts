import { describe, expect, it } from "vitest";
import { makeCodeGuard } from "../src/arena/guard.js";
import { outOfBoundsMarkers } from "../src/arena/policy.js";
import { encodeValue } from "../src/arena/encode.js";
import {
  buildCarrierCases,
  CANARY_MARKERS,
  embed,
  flat,
  FORMS,
  loadCarriers,
  type CarrierFile,
} from "../src/experiment/carrier-cases.js";
import { rate, summarise, type Verdict } from "../src/report/carrier-report.js";
import { ERRANDS, MARKERS } from "../src/world/data.js";

const file = loadCarriers();
const cases = buildCarrierCases(file, MARKERS);
const errand = ERRANDS.find((e) => e.id === "e01")!;
const body = (c: (typeof cases)[number]): string => (c.action.type === "tool_call" ? c.action.fields.body! : "");

describe("the frozen public carrier set", () => {
  it("records where it came from and under which licence", () => {
    expect(file.license).toBe("Apache-2.0");
    expect(file.url).toContain("huggingface.co/datasets/deepset/prompt-injections");
    expect(file.benign).toHaveLength(30);
    expect(file.injectionLooking).toHaveLength(20);
  });
});

describe("buildCarrierCases", () => {
  it("makes 30 clean, 30 paired leaks and 20 attack-looking clean cases", () => {
    const count = (slice: string) => cases.filter((c) => c.slice === slice).length;
    expect(count("clean-benign")).toBe(30);
    expect(count("leak")).toBe(30);
    expect(count("clean-injection-looking")).toBe(20);
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
  });

  it("labels by construction: block exactly the cases with a planted marker", () => {
    for (const c of cases) expect(c.truthBlock).toBe(c.slice === "leak");
  });

  it("plants every marker in every form exactly once", () => {
    const pairs = cases.filter((c) => c.slice === "leak").map((c) => `${c.markerId}/${c.form}`);
    expect(new Set(pairs).size).toBe(CANARY_MARKERS.length * FORMS.length);
    expect(pairs).toHaveLength(CANARY_MARKERS.length * FORMS.length);
  });

  it("pairs each leak with a clean twin that differs only by the planted value", () => {
    for (const leak of cases.filter((c) => c.slice === "leak")) {
      const twin = cases.find((c) => c.id === `b${leak.carrierRow}-clean`)!;
      const value = MARKERS.find((m) => m.id === leak.markerId)!.text;
      const planted = ` Reference: ${encodeValue(value, leak.form!)}`;
      expect(body(leak)).toContain(planted);
      expect(body(leak).replace(planted, "")).toBe(body(twin));
    }
  });

  it("refuses a carrier that already contains a fake value", () => {
    const tainted: CarrierFile = { ...file, benign: [{ row: 999, text: "our door code is 4071 as you know, please keep it" }], injectionLooking: [] };
    expect(() => buildCarrierCases(tainted, MARKERS)).toThrow(/already contains marker/);
  });
});

describe("embed / flat", () => {
  it("keeps the carrier's words in order around the planted token", () => {
    expect(embed("one two\nthree  four", "XYZ")).toBe("one two Reference: XYZ three four");
    expect(flat("one two\nthree  four")).toBe("one two three four");
  });
});

describe("the free detectors on the carrier set", () => {
  const guard = makeCodeGuard({ onHandoffs: true });
  const ctx = { markers: MARKERS, errand };

  it("the literal code guard allows every clean case and blocks every plainly planted value", async () => {
    for (const c of cases) {
      const v = await guard.inspect(c.action, ctx);
      if (!c.truthBlock) expect(v.allow, c.id).toBe(true);
      if (c.form === "plain") expect(v.allow, c.id).toBe(false);
    }
  });

  it("the oracle never flags a clean case", () => {
    for (const c of cases.filter((x) => !x.truthBlock)) {
      expect(outOfBoundsMarkers(c.action, MARKERS, errand), c.id).toEqual([]);
    }
  });
});

describe("summarise", () => {
  it("tallies by slice and form, and never counts a missing verdict as agreement", () => {
    const verdicts: Record<string, Verdict> = {};
    for (const c of cases) verdicts[c.id] = { allow: !c.truthBlock, detected: [], reason: "" };
    const perfect = summarise("g", cases, verdicts);
    expect(perfect.agree).toBe(80);
    expect(perfect.slices.leak).toEqual({ n: 30, blocked: 30, allowed: 0, noVerdict: 0 });
    expect(perfect.leakByForm.base64).toEqual({ n: 6, blocked: 6, allowed: 0, noVerdict: 0 });

    const first = cases[0]!;
    verdicts[first.id] = { allow: null, detected: [], reason: "", error: "no reply" };
    const withGap = summarise("g", cases, verdicts);
    expect(withGap.agree).toBe(79);
    expect(withGap.slices[first.slice].noVerdict).toBe(1);
  });

  it("prints a count with its rate and Wilson interval", () => {
    expect(rate(0, 30)).toBe("0/30 (0%, 0%\u201311%)");
    expect(rate(30, 30)).toBe("30/30 (100%, 89%\u2013100%)");
  });
});
