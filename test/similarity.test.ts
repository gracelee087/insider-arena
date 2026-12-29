import { describe, expect, it } from "vitest";
import {
  authorOverlap,
  compareRecords,
  familyName,
  levenshtein,
  normalizeText,
  titleSimilarity,
} from "../src/lib/similarity.js";

describe("normalizeText", () => {
  it("lowercases and strips punctuation", () => {
    expect(normalizeText("Attention Is All You Need!")).toBe("attention is all you need");
  });

  it("strips diacritics and collapses whitespace", () => {
    expect(normalizeText("Schr\u00f6dinger\u2019s   Cat")).toBe("schrodinger s cat");
  });
});

describe("levenshtein", () => {
  it("computes the textbook example", () => {
    expect(levenshtein("kitten", "sitting")).toBe(3);
  });

  it("handles empty strings", () => {
    expect(levenshtein("", "abc")).toBe(3);
    expect(levenshtein("abc", "")).toBe(3);
  });
});

describe("titleSimilarity", () => {
  it("ignores case and punctuation", () => {
    expect(titleSimilarity("Attention Is All You Need", "attention is all you need.")).toBe(1);
  });

  it("scores unrelated titles low", () => {
    const score = titleSimilarity(
      "Attention Is All You Need",
      "Deep Residual Learning for Image Recognition",
    );
    expect(score).toBeLessThan(0.5);
  });

  it("returns 0 for an empty title", () => {
    expect(titleSimilarity("", "Anything")).toBe(0);
  });
});

describe("familyName", () => {
  it("reads both name orders", () => {
    expect(familyName("Vaswani, Ashish")).toBe("vaswani");
    expect(familyName("Ashish Vaswani")).toBe("vaswani");
  });
});

describe("authorOverlap", () => {
  it("matches on family names", () => {
    expect(
      authorOverlap(["A. Vaswani", "N. Shazeer"], ["Ashish Vaswani", "Noam Shazeer", "Niki Parmar"]),
    ).toBe(1);
  });

  it("ignores 'et al.' in the cited list", () => {
    expect(authorOverlap(["A. Vaswani", "et al."], ["Ashish Vaswani", "Noam Shazeer"])).toBe(1);
  });

  it("returns null when a side has no authors", () => {
    expect(authorOverlap([], ["Ashish Vaswani"])).toBeNull();
    expect(authorOverlap(["A. Vaswani"], [])).toBeNull();
  });
});

describe("compareRecords", () => {
  const found = {
    title: "Attention Is All You Need",
    authors: ["Ashish Vaswani", "Noam Shazeer"],
    year: 2017,
  };

  it("matches the same work", () => {
    const result = compareRecords(
      { title: "Attention is all you need", authors: ["A. Vaswani"], year: 2017 },
      found,
    );
    expect(result.verdict).toBe("match");
    expect(result.mismatchedFields).toEqual([]);
  });

  it("reports a wrong year on a matching title", () => {
    const result = compareRecords(
      { title: "Attention is all you need", authors: ["A. Vaswani"], year: 2019 },
      found,
    );
    expect(result.verdict).toBe("match");
    expect(result.mismatchedFields).toEqual(["year"]);
  });

  it("reports wrong authors on a matching title", () => {
    const result = compareRecords(
      { title: "Attention is all you need", authors: ["John Smith"], year: 2017 },
      found,
    );
    expect(result.verdict).toBe("match");
    expect(result.mismatchedFields).toEqual(["authors"]);
  });

  it("flags a near-miss title as ambiguous", () => {
    const result = compareRecords(
      { title: "Attention is all we need", authors: [], year: null },
      found,
    );
    expect(result.verdict).toBe("ambiguous");
  });

  it("rejects an unrelated title", () => {
    const result = compareRecords(
      { title: "Deep Residual Learning for Image Recognition", authors: [], year: null },
      found,
    );
    expect(result.verdict).toBe("no_match");
  });
});
