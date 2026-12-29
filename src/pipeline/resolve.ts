/**
 * Resolve step: find the work a reference points to.
 *
 * This is the deterministic path. It calls the metadata sources in a fixed
 * order and scores every candidate in code. Three outcomes are kept apart on
 * purpose:
 *
 *   not_found     every source answered and none has the work. This is NOT
 *                 a claim that the reference is fabricated; the work may
 *                 simply not be indexed by these sources.
 *   unverifiable  at least one lookup failed, so absence proves nothing.
 *   ambiguous     a near-miss title that code alone should not decide.
 */

import { extractArxivId, isArxivDoi } from "../lib/identifiers.js";
import { compareRecords, familyName, type MatchResult } from "../lib/similarity.js";
import type { SourceName, SourceRecord, Sources } from "../tools/sources/types.js";

export interface CitedReference {
  /** Label used in the manuscript, e.g. "[12]" or "Vaswani et al., 2017". */
  key: string;
  /** The reference exactly as written. */
  raw: string;
  title: string;
  authors: string[];
  year: number | null;
  doi: string | null;
  arxivId: string | null;
}

export interface LookupAttempt {
  source: SourceName;
  method: "doi" | "arxiv_id" | "search";
  outcome: "match" | "ambiguous" | "different_work" | "no_record" | "failed";
  detail: string;
}

export interface Candidate {
  record: SourceRecord;
  match: MatchResult;
}

export type ResolveOutcome =
  | {
      status: "matched";
      record: SourceRecord;
      match: MatchResult;
      /** The cited DOI or arXiv id resolved to a different work than the cited title. */
      identifierMismatch: boolean;
      attempts: LookupAttempt[];
    }
  | { status: "ambiguous"; candidates: Candidate[]; attempts: LookupAttempt[] }
  | { status: "not_found"; attempts: LookupAttempt[] }
  | { status: "unverifiable"; attempts: LookupAttempt[] };

interface Step {
  source: SourceName;
  method: LookupAttempt["method"];
  run: () => Promise<SourceRecord[]>;
}

const asList = (record: SourceRecord | null): SourceRecord[] => (record === null ? [] : [record]);

/** Closer title wins; between near-equal titles, the one whose authors agree. */
function better(a: Candidate, b: Candidate): Candidate {
  const titleGap = b.match.titleScore - a.match.titleScore;
  if (Math.abs(titleGap) > 0.02) return titleGap > 0 ? b : a;
  return (b.match.authorScore ?? 0) > (a.match.authorScore ?? 0) ? b : a;
}

/**
 * Whether a record from another source is the same work. A matching title is
 * not enough: short titles such as "Deep learning" are shared by unrelated
 * papers, so the authors must agree too. The year may differ, because a
 * preprint often predates the published version.
 */
function isSameWork(record: SourceRecord, candidate: SourceRecord): boolean {
  const match = compareRecords(record, candidate);
  return (
    match.verdict === "match" &&
    match.authorScore !== null &&
    !match.mismatchedFields.includes("authors")
  );
}

function describeError(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

function bibliographicQuery(reference: CitedReference): string {
  const firstAuthor = reference.authors[0];
  return [
    reference.title,
    firstAuthor === undefined ? "" : familyName(firstAuthor),
    reference.year ?? "",
  ]
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function planSteps(reference: CitedReference, sources: Sources): Step[] {
  const steps: Step[] = [];
  const { doi, title } = reference;
  const arxivId =
    reference.arxivId ?? (doi !== null && isArxivDoi(doi) ? extractArxivId(doi) : null);

  if (arxivId !== null) {
    steps.push({
      source: "arxiv",
      method: "arxiv_id",
      run: async () => asList(await sources.arxiv.lookupId(arxivId)),
    });
  }
  // arXiv DOIs are DataCite DOIs; Crossref and this lookup path do not cover them.
  if (doi !== null && !isArxivDoi(doi)) {
    steps.push({
      source: "crossref",
      method: "doi",
      run: async () => asList(await sources.crossref.lookupDoi(doi)),
    });
    steps.push({
      source: "openalex",
      method: "doi",
      run: async () => asList(await sources.openalex.lookupDoi(doi)),
    });
  }
  if (title.trim().length > 0) {
    steps.push({
      source: "crossref",
      method: "search",
      run: () => sources.crossref.search(bibliographicQuery(reference)),
    });
    steps.push({ source: "arxiv", method: "search", run: () => sources.arxiv.searchTitle(title) });
    // Last: keyless OpenAlex allows only a small number of searches per day.
    steps.push({
      source: "openalex",
      method: "search",
      run: () => sources.openalex.searchTitle(title),
    });
  }
  return steps;
}

export async function resolveReference(
  reference: CitedReference,
  sources: Sources,
): Promise<ResolveOutcome> {
  const attempts: LookupAttempt[] = [];
  const ambiguous: Candidate[] = [];
  let identifierMismatch = false;

  const steps = planSteps(reference, sources);
  // Nothing to look up with: no identifier and no title.
  if (steps.length === 0) return { status: "unverifiable", attempts };

  for (const { source, method, run } of steps) {
    let records: SourceRecord[];
    try {
      records = await run();
    } catch (error) {
      attempts.push({ source, method, outcome: "failed", detail: describeError(error) });
      continue;
    }
    if (records.length === 0) {
      attempts.push({ source, method, outcome: "no_record", detail: "no record returned" });
      continue;
    }

    const best = records
      .map((record): Candidate => ({ record, match: compareRecords(reference, record) }))
      .reduce(better);
    const score = best.match.titleScore.toFixed(2);

    if (best.match.verdict === "match") {
      attempts.push({ source, method, outcome: "match", detail: best.record.title });
      return {
        status: "matched",
        record: best.record,
        match: best.match,
        identifierMismatch,
        attempts,
      };
    }
    if (best.match.verdict === "ambiguous") {
      ambiguous.push(best);
      attempts.push({
        source,
        method,
        outcome: "ambiguous",
        detail: `closest title (${score}): ${best.record.title}`,
      });
      continue;
    }
    if (method === "search") {
      attempts.push({
        source,
        method,
        outcome: "no_record",
        detail: `${records.length} result(s), closest title scored ${score}`,
      });
    } else {
      identifierMismatch = true;
      attempts.push({
        source,
        method,
        outcome: "different_work",
        detail: `identifier resolves to: ${best.record.title}`,
      });
    }
  }

  if (ambiguous.length > 0) return { status: "ambiguous", candidates: ambiguous, attempts };
  if (attempts.some((attempt) => attempt.outcome === "failed")) {
    return { status: "unverifiable", attempts };
  }
  return { status: "not_found", attempts };
}

export type AbstractLookup =
  | { abstract: string; source: SourceName }
  /** `lookupFailed` separates "no source has an abstract" from "could not ask". */
  | { abstract: null; lookupFailed: boolean };

/**
 * Get an abstract for a resolved record, asking the other sources when the
 * record's own source has none.
 */
export async function findAbstract(record: SourceRecord, sources: Sources): Promise<AbstractLookup> {
  if (record.abstract !== null) return { abstract: record.abstract, source: record.source };

  const { doi } = record;
  const lookups: Array<() => Promise<SourceRecord | null>> = [];
  if (doi !== null && !isArxivDoi(doi)) {
    if (record.source !== "openalex") lookups.push(() => sources.openalex.lookupDoi(doi));
    if (record.source !== "crossref") lookups.push(() => sources.crossref.lookupDoi(doi));
  }
  if (record.source !== "arxiv") {
    // A preprint of the same work: title and authors must both agree.
    lookups.push(async () => {
      const candidates = await sources.arxiv.searchTitle(record.title);
      return candidates.find((candidate) => isSameWork(record, candidate)) ?? null;
    });
  }

  let lookupFailed = false;
  for (const lookup of lookups) {
    try {
      const other = await lookup();
      if (other !== null && other.abstract !== null) {
        return { abstract: other.abstract, source: other.source };
      }
    } catch {
      lookupFailed = true;
    }
  }
  return { abstract: null, lookupFailed };
}
