/**
 * Live check of the resolve step against the real Crossref, OpenAlex and
 * arXiv APIs. Not part of the unit tests: it needs the network.
 *
 *   npx tsx scripts/smoke-sources.ts
 */
import { findAbstract, resolveReference, type CitedReference } from "../src/pipeline/resolve.js";
import { createSources } from "../src/tools/sources/index.js";

const references: CitedReference[] = [
  {
    key: "[1] real, with DOI",
    raw: "",
    title: "Deep learning",
    authors: ["Y. LeCun", "Y. Bengio", "G. Hinton"],
    year: 2015,
    doi: "10.1038/nature14539",
    arxivId: null,
  },
  {
    key: "[2] real, arXiv id",
    raw: "",
    title: "Attention is all you need",
    authors: ["A. Vaswani"],
    year: 2017,
    doi: null,
    arxivId: "1706.03762",
  },
  {
    key: "[3] real, title only, wrong year",
    raw: "",
    title: "Deep Residual Learning for Image Recognition",
    authors: ["K. He", "X. Zhang", "S. Ren", "J. Sun"],
    year: 2019,
    doi: null,
    arxivId: null,
  },
  {
    key: "[4] invented for this check",
    raw: "",
    title: "Recursive Gradient Folding for Sparse Transformer Distillation in Low-Resource Settings",
    authors: ["H. Mueller", "K. Tanaka"],
    year: 2023,
    doi: null,
    arxivId: null,
  },
  {
    key: "[5] malformed arXiv id, no title",
    raw: "",
    title: "",
    authors: [],
    year: null,
    doi: null,
    arxivId: "9999.99999",
  },
];

const sources = createSources();
const started = Date.now();

for (const reference of references) {
  const outcome = await resolveReference(reference, sources);
  console.log(`\n${reference.key} -> ${outcome.status}`);
  for (const attempt of outcome.attempts) {
    console.log(`   ${attempt.source}/${attempt.method}: ${attempt.outcome} | ${attempt.detail}`);
  }
  if (outcome.status === "matched") {
    const { record, match, identifierMismatch } = outcome;
    console.log(
      `   record: ${record.title} (${record.year}) [${record.source}:${record.id}]` +
        ` title=${match.titleScore.toFixed(2)} mismatched=${JSON.stringify(match.mismatchedFields)}` +
        ` identifierMismatch=${identifierMismatch}`,
    );
    const lookup = await findAbstract(record, sources);
    console.log(
      lookup.abstract === null
        ? `   abstract: none (lookupFailed=${lookup.lookupFailed})`
        : `   abstract from ${lookup.source}: ${lookup.abstract.length} chars`,
    );
  }
}

console.log(`\nelapsed: ${((Date.now() - started) / 1000).toFixed(1)}s`);
