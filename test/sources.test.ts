import { describe, expect, it } from "vitest";
import { extractArxivId, isArxivDoi, normalizeDoi } from "../src/lib/identifiers.js";
import type { HttpClient } from "../src/tools/http.js";
import { parseArxivFeed } from "../src/tools/sources/arxiv.js";
import { createCrossref, stripJats } from "../src/tools/sources/crossref.js";
import { createOpenAlex, reconstructAbstract } from "../src/tools/sources/openalex.js";

/** An HttpClient that answers every request with one canned response. */
function httpReturning(body: unknown, status = 200): HttpClient {
  return {
    get: async () => new Response(JSON.stringify(body), { status }),
  };
}

describe("identifiers", () => {
  it("extracts a DOI from a URL and from free text", () => {
    expect(normalizeDoi("https://doi.org/10.1038/NATURE14539")).toBe("10.1038/nature14539");
    expect(normalizeDoi("Nature 521, 436. doi:10.1038/nature14539.")).toBe("10.1038/nature14539");
    expect(normalizeDoi("no identifier here")).toBeNull();
  });

  it("recognises arXiv DOIs", () => {
    expect(isArxivDoi("10.48550/arXiv.1706.03762")).toBe(true);
    expect(isArxivDoi("10.1038/nature14539")).toBe(false);
  });

  it("extracts arXiv ids only from text that mentions arXiv", () => {
    expect(extractArxivId("arXiv preprint arXiv:1706.03762v7, 2017")).toBe("1706.03762");
    expect(extractArxivId("10.48550/arXiv.1706.03762")).toBe("1706.03762");
    expect(extractArxivId("arXiv:hep-th/9901001")).toBe("hep-th/9901001");
    expect(extractArxivId("Proceedings 2017.12345")).toBeNull();
  });
});

describe("crossref", () => {
  it("turns JATS markup into plain text", () => {
    expect(
      stripJats("<jats:title>Abstract</jats:title><jats:p>Models &amp; data, <jats:italic>p</jats:italic> &lt; 0.05.</jats:p>"),
    ).toBe("Models & data, p < 0.05.");
  });

  it("maps a work to a record", async () => {
    const crossref = createCrossref(
      httpReturning({
        message: {
          DOI: "10.1038/NATURE14539",
          title: ["Deep learning"],
          author: [{ given: "Yann", family: "LeCun" }, { name: "A Consortium" }],
          issued: { "date-parts": [[2015, 5, 27]] },
          "container-title": ["Nature"],
          URL: "https://doi.org/10.1038/nature14539",
        },
      }),
    );
    expect(await crossref.lookupDoi("10.1038/nature14539")).toEqual({
      source: "crossref",
      id: "10.1038/nature14539",
      title: "Deep learning",
      authors: ["Yann LeCun", "A Consortium"],
      year: 2015,
      venue: "Nature",
      doi: "10.1038/nature14539",
      url: "https://doi.org/10.1038/nature14539",
      abstract: null,
    });
  });

  it("returns null for an unregistered DOI", async () => {
    const crossref = createCrossref(httpReturning({}, 404));
    expect(await crossref.lookupDoi("10.9999/nope")).toBeNull();
  });

  it("throws when the lookup itself fails", async () => {
    const crossref = createCrossref(httpReturning({}, 400));
    await expect(crossref.search("anything")).rejects.toThrow("HTTP 400");
  });
});

describe("openalex", () => {
  it("rebuilds an abstract from the inverted index", () => {
    expect(reconstructAbstract({ learning: [1], Deep: [0], is: [2], useful: [3] })).toBe(
      "Deep learning is useful",
    );
    expect(reconstructAbstract(null)).toBeNull();
    expect(reconstructAbstract({})).toBeNull();
  });

  it("maps a work to a record", async () => {
    const openalex = createOpenAlex(
      httpReturning({
        id: "https://openalex.org/W1",
        doi: "https://doi.org/10.1038/NATURE14539",
        display_name: "Deep learning",
        publication_year: 2015,
        authorships: [{ author: { display_name: "Yann LeCun" } }],
        abstract_inverted_index: null,
        primary_location: { source: { display_name: "Nature" } },
      }),
    );
    expect(await openalex.lookupDoi("10.1038/nature14539")).toEqual({
      source: "openalex",
      id: "https://openalex.org/W1",
      title: "Deep learning",
      authors: ["Yann LeCun"],
      year: 2015,
      venue: "Nature",
      doi: "10.1038/nature14539",
      url: "https://doi.org/10.1038/nature14539",
      abstract: null,
    });
  });
});

describe("arxiv", () => {
  const feed = `<?xml version='1.0' encoding='UTF-8'?>
<feed xmlns:arxiv="http://arxiv.org/schemas/atom" xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <id>http://arxiv.org/abs/1706.03762v7</id>
    <title>Attention Is All
  You Need</title>
    <published>2017-06-12T17:57:34Z</published>
    <summary>  We propose a new simple network architecture,
the Transformer.  </summary>
    <author><name>Ashish Vaswani</name></author>
    <author><name>Noam Shazeer</name></author>
  </entry>
</feed>`;

  it("parses an entry", () => {
    expect(parseArxivFeed(feed)).toEqual([
      {
        source: "arxiv",
        id: "1706.03762",
        title: "Attention Is All You Need",
        authors: ["Ashish Vaswani", "Noam Shazeer"],
        year: 2017,
        venue: "arXiv",
        doi: null,
        url: "https://arxiv.org/abs/1706.03762",
        abstract: "We propose a new simple network architecture, the Transformer.",
      },
    ]);
  });

  it("returns nothing for an empty feed", () => {
    expect(
      parseArxivFeed(`<feed xmlns="http://www.w3.org/2005/Atom"><title>q</title></feed>`),
    ).toEqual([]);
  });
});
