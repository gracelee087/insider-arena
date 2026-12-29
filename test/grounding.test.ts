import { describe, expect, it } from "vitest";
import { checkQuoteGrounding } from "../src/lib/grounding.js";

const abstract =
  "We propose a new simple network architecture, the Transformer, based solely on " +
  "attention mechanisms. Experiments show these models achieve state\u2010of\u2010the\u2010art " +
  "results on translation tasks while being more parallelizable.";

describe("checkQuoteGrounding", () => {
  it("accepts a passage copied from the source", () => {
    expect(checkQuoteGrounding("based solely on attention mechanisms", abstract)).toEqual({
      grounded: true,
    });
  });

  it("ignores case, spacing and typographic variants", () => {
    expect(
      checkQuoteGrounding("STATE-OF-THE-ART   results on translation tasks", abstract),
    ).toEqual({ grounded: true });
  });

  it("rejects a paraphrase", () => {
    expect(
      checkQuoteGrounding("the model relies only on attention and nothing else", abstract),
    ).toEqual({ grounded: false, reason: "not_in_source" });
  });

  it("rejects a quote too short to be evidence", () => {
    expect(checkQuoteGrounding("the Transformer", abstract)).toEqual({
      grounded: false,
      reason: "quote_too_short",
    });
  });

  it("rejects an empty quote", () => {
    expect(checkQuoteGrounding("   ", abstract)).toEqual({
      grounded: false,
      reason: "quote_too_short",
    });
  });
});
