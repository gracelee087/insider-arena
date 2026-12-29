/**
 * Deterministic bibliographic comparison.
 *
 * The LLM never decides on its own that two records are the same work: every
 * match it proposes is re-scored here in plain code.
 */

/** Lowercase, strip diacritics and punctuation, collapse whitespace. */
export function normalizeText(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** Classic two-row Levenshtein edit distance. */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  let current = new Array<number>(b.length + 1).fill(0);

  for (let i = 1; i <= a.length; i++) {
    current[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const substitution = (previous[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1);
      const deletion = (previous[j] ?? 0) + 1;
      const insertion = (current[j - 1] ?? 0) + 1;
      current[j] = Math.min(substitution, deletion, insertion);
    }
    [previous, current] = [current, previous];
  }
  return previous[b.length] ?? 0;
}

/** Similarity in [0, 1] between two titles after normalization. */
export function titleSimilarity(a: string, b: string): number {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (na.length === 0 || nb.length === 0) return 0;
  const distance = levenshtein(na, nb);
  return 1 - distance / Math.max(na.length, nb.length);
}

/**
 * Family name of an author string in either "Given Family" or
 * "Family, Given" order.
 */
export function familyName(author: string): string {
  const trimmed = author.trim();
  const family = trimmed.includes(",")
    ? (trimmed.split(",")[0] ?? "")
    : (trimmed.split(/\s+/).at(-1) ?? "");
  return normalizeText(family);
}

/**
 * Share of the cited authors whose family name appears among the record's
 * authors. Returns null when either side lists no authors, because an absent
 * list is not evidence of a mismatch.
 */
export function authorOverlap(cited: string[], found: string[]): number | null {
  const citedNames = cited
    .filter((author) => !/^\s*et\s+al\.?\s*$/i.test(author))
    .map(familyName)
    .filter((name) => name.length > 0);
  const foundNames = new Set(found.map(familyName).filter((name) => name.length > 0));
  if (citedNames.length === 0 || foundNames.size === 0) return null;
  const hits = citedNames.filter((name) => foundNames.has(name)).length;
  return hits / citedNames.length;
}

export interface BibRecord {
  title: string;
  authors: string[];
  year: number | null;
}

export type MatchVerdict = "match" | "ambiguous" | "no_match";

export interface MatchResult {
  verdict: MatchVerdict;
  titleScore: number;
  authorScore: number | null;
  /** Fields that disagree even though the title identifies the same work. */
  mismatchedFields: Array<"authors" | "year">;
}

/**
 * Initial thresholds chosen by hand. They have NOT been calibrated on a
 * labelled set; treat them as defaults to tune, not as measured values.
 */
export const TITLE_MATCH_THRESHOLD = 0.9;
export const TITLE_AMBIGUOUS_THRESHOLD = 0.75;
export const AUTHOR_MATCH_THRESHOLD = 0.5;

/** Compare a reference as cited with a record returned by a metadata source. */
export function compareRecords(cited: BibRecord, found: BibRecord): MatchResult {
  const titleScore = titleSimilarity(cited.title, found.title);
  const authorScore = authorOverlap(cited.authors, found.authors);

  if (titleScore < TITLE_AMBIGUOUS_THRESHOLD) {
    return { verdict: "no_match", titleScore, authorScore, mismatchedFields: [] };
  }
  if (titleScore < TITLE_MATCH_THRESHOLD) {
    return { verdict: "ambiguous", titleScore, authorScore, mismatchedFields: [] };
  }

  const mismatchedFields: MatchResult["mismatchedFields"] = [];
  if (authorScore !== null && authorScore < AUTHOR_MATCH_THRESHOLD) {
    mismatchedFields.push("authors");
  }
  if (cited.year !== null && found.year !== null && cited.year !== found.year) {
    mismatchedFields.push("year");
  }
  return { verdict: "match", titleScore, authorScore, mismatchedFields };
}
