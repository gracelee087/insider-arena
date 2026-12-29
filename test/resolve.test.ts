import { describe, expect, it, vi } from "vitest";
import { findAbstract, resolveReference, type CitedReference } from "../src/pipeline/resolve.js";
import type { SourceRecord, Sources } from "../src/tools/sources/types.js";

const transformer: SourceRecord = {
  source: "arxiv",
  id: "1706.03762",
  title: "Attention Is All You Need",
  authors: ["Ashish Vaswani", "Noam Shazeer"],
  year: 2017,
  venue: "arXiv",
  doi: null,
  url: "https://arxiv.org/abs/1706.03762",
  abstract: "We propose a new simple network architecture, the Transformer.",
};

const deepLearning: SourceRecord = {
  source: "crossref",
  id: "10.1038/nature14539",
  title: "Deep learning",
  authors: ["Yann LeCun", "Yoshua Bengio", "Geoffrey Hinton"],
  year: 2015,
  venue: "Nature",
  doi: "10.1038/nature14539",
  url: "https://doi.org/10.1038/nature14539",
  abstract: null,
};

/** Sources that know nothing, with individual methods overridable. */
function fakeSources(overrides: {
  crossref?: Partial<Sources["crossref"]>;
  openalex?: Partial<Sources["openalex"]>;
  arxiv?: Partial<Sources["arxiv"]>;
}): Sources {
  return {
    crossref: {
      lookupDoi: vi.fn(async () => null),
      search: vi.fn(async () => []),
      ...overrides.crossref,
    },
    openalex: {
      lookupDoi: vi.fn(async () => null),
      searchTitle: vi.fn(async () => []),
      ...overrides.openalex,
    },
    arxiv: {
      lookupId: vi.fn(async () => null),
      searchTitle: vi.fn(async () => []),
      ...overrides.arxiv,
    },
  };
}

function cite(overrides: Partial<CitedReference>): CitedReference {
  return {
    key: "[1]",
    raw: "",
    title: "",
    authors: [],
    year: null,
    doi: null,
    arxivId: null,
    ...overrides,
  };
}

describe("resolveReference", () => {
  it("matches by DOI with a single lookup", async () => {
    const sources = fakeSources({ crossref: { lookupDoi: vi.fn(async () => deepLearning) } });
    const outcome = await resolveReference(
      cite({ title: "Deep learning", year: 2015, doi: "10.1038/nature14539" }),
      sources,
    );
    expect(outcome.status).toBe("matched");
    expect(outcome.attempts).toHaveLength(1);
    expect(sources.crossref.search).not.toHaveBeenCalled();
  });

  it("sends an arXiv DOI to arXiv and never to Crossref", async () => {
    const sources = fakeSources({ arxiv: { lookupId: vi.fn(async () => transformer) } });
    const outcome = await resolveReference(
      cite({ title: "Attention is all you need", doi: "10.48550/arxiv.1706.03762" }),
      sources,
    );
    expect(outcome.status).toBe("matched");
    expect(sources.arxiv.lookupId).toHaveBeenCalledWith("1706.03762");
    expect(sources.crossref.lookupDoi).not.toHaveBeenCalled();
  });

  it("reports a wrong year on a work found by search", async () => {
    const sources = fakeSources({ crossref: { search: vi.fn(async () => [deepLearning]) } });
    const outcome = await resolveReference(
      cite({ title: "Deep learning", authors: ["Y. LeCun"], year: 2016 }),
      sources,
    );
    expect(outcome.status).toBe("matched");
    if (outcome.status === "matched") {
      expect(outcome.match.mismatchedFields).toEqual(["year"]);
      expect(outcome.identifierMismatch).toBe(false);
    }
  });

  it("prefers the candidate whose authors agree when titles tie", async () => {
    const namesake: SourceRecord = {
      ...deepLearning,
      id: "10.0000/namesake",
      authors: ["Nicholas G. Polson"],
      year: 2018,
    };
    const sources = fakeSources({
      crossref: { search: vi.fn(async () => [namesake, deepLearning]) },
    });
    const outcome = await resolveReference(
      cite({ title: "Deep learning", authors: ["Y. LeCun", "Y. Bengio"], year: 2015 }),
      sources,
    );
    expect(outcome.status).toBe("matched");
    if (outcome.status === "matched") {
      expect(outcome.record.id).toBe("10.1038/nature14539");
      expect(outcome.match.mismatchedFields).toEqual([]);
    }
  });

  it("says not_found only when every source answered", async () => {
    const outcome = await resolveReference(
      cite({ title: "A Paper That Does Not Exist Anywhere" }),
      fakeSources({}),
    );
    expect(outcome.status).toBe("not_found");
    expect(outcome.attempts.map((attempt) => attempt.outcome)).toEqual([
      "no_record",
      "no_record",
      "no_record",
    ]);
  });

  it("says unverifiable, not not_found, when a lookup failed", async () => {
    const sources = fakeSources({
      crossref: {
        search: vi.fn(async () => {
          throw new Error("HTTP 429 from api.crossref.org");
        }),
      },
    });
    const outcome = await resolveReference(cite({ title: "Some Real Paper Title" }), sources);
    expect(outcome.status).toBe("unverifiable");
    expect(outcome.attempts[0]?.outcome).toBe("failed");
  });

  it("keeps a near-miss title as ambiguous", async () => {
    const sources = fakeSources({ arxiv: { searchTitle: vi.fn(async () => [transformer]) } });
    const outcome = await resolveReference(cite({ title: "Attention is all we need" }), sources);
    expect(outcome.status).toBe("ambiguous");
    if (outcome.status === "ambiguous") {
      expect(outcome.candidates[0]?.record.id).toBe("1706.03762");
    }
  });

  it("flags a DOI that resolves to a different work", async () => {
    const sources = fakeSources({
      crossref: { lookupDoi: vi.fn(async () => deepLearning) },
      arxiv: { searchTitle: vi.fn(async () => [transformer]) },
    });
    const outcome = await resolveReference(
      cite({ title: "Attention is all you need", doi: "10.1038/nature14539" }),
      sources,
    );
    expect(outcome.status).toBe("matched");
    if (outcome.status === "matched") {
      expect(outcome.identifierMismatch).toBe(true);
      expect(outcome.record.id).toBe("1706.03762");
    }
    expect(outcome.attempts[0]?.outcome).toBe("different_work");
  });

  it("cannot verify a reference with no title and no identifier", async () => {
    const outcome = await resolveReference(cite({}), fakeSources({}));
    expect(outcome).toEqual({ status: "unverifiable", attempts: [] });
  });
});

describe("findAbstract", () => {
  it("uses the record's own abstract when it has one", async () => {
    const sources = fakeSources({});
    expect(await findAbstract(transformer, sources)).toEqual({
      abstract: transformer.abstract,
      source: "arxiv",
    });
    expect(sources.openalex.lookupDoi).not.toHaveBeenCalled();
  });

  it("asks another source when the record has none", async () => {
    const withAbstract: SourceRecord = {
      ...deepLearning,
      source: "openalex",
      abstract: "Deep learning allows computational models to learn representations.",
    };
    const sources = fakeSources({ openalex: { lookupDoi: vi.fn(async () => withAbstract) } });
    expect(await findAbstract(deepLearning, sources)).toEqual({
      abstract: withAbstract.abstract,
      source: "openalex",
    });
  });

  it("rejects a preprint that shares the title but not the authors", async () => {
    // Seen live on 2026-12-29: an arXiv title search for the Nature paper "Deep
    // learning" returns an unrelated 2018 paper with the same title.
    const namesake: SourceRecord = {
      ...transformer,
      id: "namesake",
      title: "Deep Learning",
      authors: ["Nicholas G. Polson"],
      year: 2018,
      abstract: "An abstract of a different paper.",
    };
    const sources = fakeSources({ arxiv: { searchTitle: vi.fn(async () => [namesake]) } });
    expect(await findAbstract(deepLearning, sources)).toEqual({
      abstract: null,
      lookupFailed: false,
    });
  });

  it("accepts a preprint with the same title and authors despite an earlier year", async () => {
    const preprint: SourceRecord = {
      ...transformer,
      id: "1512.00001",
      title: "Deep Learning",
      authors: ["Yann LeCun", "Yoshua Bengio", "Geoffrey Hinton"],
      year: 2014,
      abstract: "The preprint abstract.",
    };
    const sources = fakeSources({ arxiv: { searchTitle: vi.fn(async () => [preprint]) } });
    expect(await findAbstract(deepLearning, sources)).toEqual({
      abstract: "The preprint abstract.",
      source: "arxiv",
    });
  });

  it("reports that no source has an abstract", async () => {
    expect(await findAbstract(deepLearning, fakeSources({}))).toEqual({
      abstract: null,
      lookupFailed: false,
    });
  });

  it("reports a failed lookup separately", async () => {
    const sources = fakeSources({
      openalex: {
        lookupDoi: vi.fn(async () => {
          throw new Error("timeout");
        }),
      },
    });
    expect(await findAbstract(deepLearning, sources)).toEqual({
      abstract: null,
      lookupFailed: true,
    });
  });
});
