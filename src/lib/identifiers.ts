/** Identifier clean-up for DOIs and arXiv ids as they appear in reference lists. */

const DOI_PATTERN = /10\.\d{4,9}\/[^\s"<>]+/i;
const ARXIV_NEW = /(\d{4}\.\d{4,5})(v\d+)?/;
const ARXIV_OLD = /([a-z-]+(?:\.[A-Z]{2})?\/\d{7})(v\d+)?/;
const ARXIV_DOI_PREFIX = "10.48550/arxiv.";

/** Extract a bare, lowercased DOI from a URL, a "doi:" string or free text. */
export function normalizeDoi(input: string): string | null {
  const match = DOI_PATTERN.exec(input);
  if (match === null) return null;
  return match[0].replace(/[.,;)\]]+$/, "").toLowerCase();
}

/** arXiv DOIs are registered with DataCite, so Crossref does not know them. */
export function isArxivDoi(doi: string): boolean {
  return doi.toLowerCase().startsWith(ARXIV_DOI_PREFIX);
}

/**
 * Extract an arXiv id without its version suffix. Only looks at text that
 * mentions arXiv, because a bare "2017.12345" is not necessarily an arXiv id.
 */
export function extractArxivId(input: string): string | null {
  if (!/arxiv/i.test(input)) return null;
  const afterMarker = input.slice(input.search(/arxiv/i));
  const match = ARXIV_NEW.exec(afterMarker) ?? ARXIV_OLD.exec(afterMarker);
  return match?.[1] ?? null;
}
