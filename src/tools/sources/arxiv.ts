import { XMLParser } from "fast-xml-parser";
import { z } from "zod";
import { HttpStatusError, type HttpClient } from "../http.js";
import type { SourceRecord, Sources } from "./types.js";

const BASE = "https://export.arxiv.org/api/query";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  // Always arrays, so one entry and many entries have the same shape.
  isArray: (name) => name === "entry" || name === "author",
  // Keep ids such as "1706.03762" as strings.
  parseTagValue: false,
});

const Entry = z.object({
  id: z.string(),
  title: z.string(),
  summary: z.string().optional(),
  published: z.string().optional(),
  author: z.array(z.object({ name: z.string() })).optional(),
  "arxiv:doi": z.string().optional(),
});

const Feed = z.object({ feed: z.object({ entry: z.array(z.unknown()).optional() }) });

const collapse = (text: string) => text.replace(/\s+/g, " ").trim();

/** Parse an arXiv Atom feed. Entries that are error notices are dropped. */
export function parseArxivFeed(xml: string): SourceRecord[] {
  const feed = Feed.parse(parser.parse(xml));
  const records: SourceRecord[] = [];
  for (const raw of feed.feed.entry ?? []) {
    const parsed = Entry.safeParse(raw);
    if (!parsed.success) continue;
    const entry = parsed.data;
    // "http://arxiv.org/abs/1706.03762v7" -> "1706.03762"
    const idMatch = /arxiv\.org\/abs\/(.+?)(v\d+)?$/.exec(entry.id);
    if (idMatch?.[1] === undefined) continue; // arXiv reports errors as entries
    const arxivId = idMatch[1];
    const year = entry.published === undefined ? Number.NaN : Number(entry.published.slice(0, 4));
    const abstract = entry.summary === undefined ? "" : collapse(entry.summary);
    records.push({
      source: "arxiv",
      id: arxivId,
      title: collapse(entry.title),
      authors: (entry.author ?? []).map((author) => collapse(author.name)),
      year: Number.isInteger(year) ? year : null,
      venue: "arXiv",
      doi: entry["arxiv:doi"]?.toLowerCase() ?? null,
      url: `https://arxiv.org/abs/${arxivId}`,
      abstract: abstract.length === 0 ? null : abstract,
    });
  }
  return records;
}

export function createArxiv(http: HttpClient): Sources["arxiv"] {
  async function query(params: string): Promise<SourceRecord[]> {
    const url = `${BASE}?${params}`;
    const response = await http.get(url);
    // arXiv answers a malformed id with 400; that is "no such record".
    if (response.status === 400) return [];
    if (!response.ok) throw new HttpStatusError(response.status, url);
    return parseArxivFeed(await response.text());
  }

  return {
    async lookupId(id) {
      const records = await query(`id_list=${encodeURIComponent(id)}&max_results=1`);
      return records[0] ?? null;
    },

    async searchTitle(title, maxResults = 3) {
      const phrase = title.replace(/["\\]/g, " ").replace(/\s+/g, " ").trim();
      return query(
        `search_query=${encodeURIComponent(`ti:"${phrase}"`)}&max_results=${maxResults}`,
      );
    },
  };
}
