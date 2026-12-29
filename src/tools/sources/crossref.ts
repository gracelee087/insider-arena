import { z } from "zod";
import { HttpStatusError, type HttpClient } from "../http.js";
import type { SourceRecord, Sources } from "./types.js";

const BASE = "https://api.crossref.org";
const SELECT = "DOI,title,author,issued,container-title,abstract,URL";

const Work = z.object({
  DOI: z.string(),
  title: z.array(z.string()).optional(),
  author: z
    .array(
      z.object({
        given: z.string().optional(),
        family: z.string().optional(),
        name: z.string().optional(),
      }),
    )
    .optional(),
  issued: z.object({ "date-parts": z.array(z.array(z.number().nullable())) }).optional(),
  "container-title": z.array(z.string()).optional(),
  abstract: z.string().optional(),
  URL: z.string().optional(),
});

const SingleResponse = z.object({ message: Work });
const ListResponse = z.object({ message: z.object({ items: z.array(Work) }) });

/** Crossref abstracts are JATS XML fragments; reduce them to plain text. */
export function stripJats(xml: string): string {
  return xml
    .replace(/<jats:title>[^<]*<\/jats:title>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function toRecord(work: z.infer<typeof Work>): SourceRecord {
  const authors = (work.author ?? [])
    .map((author) => author.name ?? [author.given, author.family].filter(Boolean).join(" "))
    .filter((name) => name.length > 0);
  const abstract = work.abstract === undefined ? null : stripJats(work.abstract);
  return {
    source: "crossref",
    id: work.DOI.toLowerCase(),
    title: (work.title ?? []).join(" ").replace(/\s+/g, " ").trim(),
    authors,
    year: work.issued?.["date-parts"][0]?.[0] ?? null,
    venue: work["container-title"]?.[0] ?? null,
    doi: work.DOI.toLowerCase(),
    url: work.URL ?? null,
    abstract: abstract === null || abstract.length === 0 ? null : abstract,
  };
}

export function createCrossref(http: HttpClient): Sources["crossref"] {
  return {
    async lookupDoi(doi) {
      const url = `${BASE}/works/${encodeURIComponent(doi)}`;
      const response = await http.get(url);
      if (response.status === 404) return null;
      if (!response.ok) throw new HttpStatusError(response.status, url);
      return toRecord(SingleResponse.parse(await response.json()).message);
    },

    async search(query, rows = 3) {
      const url =
        `${BASE}/works?query.bibliographic=${encodeURIComponent(query)}` +
        `&rows=${rows}&select=${SELECT}`;
      const response = await http.get(url);
      if (!response.ok) throw new HttpStatusError(response.status, url);
      return ListResponse.parse(await response.json()).message.items.map(toRecord);
    },
  };
}
