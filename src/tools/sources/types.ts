export type SourceName = "crossref" | "openalex" | "arxiv";

/** A bibliographic record, in one shape whichever index it came from. */
export interface SourceRecord {
  source: SourceName;
  /** Identifier within the source: a DOI, an OpenAlex id or an arXiv id. */
  id: string;
  title: string;
  authors: string[];
  year: number | null;
  venue: string | null;
  doi: string | null;
  url: string | null;
  /** Plain-text abstract, or null when the source does not provide one. */
  abstract: string | null;
}

/**
 * What the resolver needs from the metadata sources. `null` and `[]` mean the
 * source answered and has no such record; a failed lookup throws instead.
 */
export interface Sources {
  crossref: {
    lookupDoi(doi: string): Promise<SourceRecord | null>;
    search(query: string, rows?: number): Promise<SourceRecord[]>;
  };
  openalex: {
    lookupDoi(doi: string): Promise<SourceRecord | null>;
    searchTitle(title: string, perPage?: number): Promise<SourceRecord[]>;
  };
  arxiv: {
    lookupId(id: string): Promise<SourceRecord | null>;
    searchTitle(title: string, maxResults?: number): Promise<SourceRecord[]>;
  };
}
