import { z } from "zod";
import { HttpStatusError, type HttpClient } from "../http.js";
import type { SourceRecord, Sources } from "./types.js";

const BASE = "https://api.openalex.org";
const SELECT =
  "id,doi,display_name,publication_year,authorships,abstract_inverted_index,primary_location";

const Work = z.object({
  id: z.string(),
  doi: z.string().nullish(),
  display_name: z.string().nullish(),
  publication_year: z.number().nullish(),
  authorships: z
    .array(z.object({ author: z.object({ display_name: z.string().nullish() }).nullish() }))
    .nullish(),
  abstract_inverted_index: z.record(z.string(), z.array(z.number())).nullish(),
  primary_location: z
    .object({ source: z.object({ display_name: z.string().nullish() }).nullish() })
    .nullish(),
});

const ListResponse = z.object({ results: z.array(Work) });

/**
 * OpenAlex ships abstracts only as an inverted index (word -> positions).
 * Put the words back in order.
 */
export function reconstructAbstract(
  index: Record<string, number[]> | null | undefined,
): string | null {
  if (index === null || index === undefined) return null;
  const words: string[] = [];
  for (const [word, positions] of Object.entries(index)) {
    for (const position of positions) words[position] = word;
  }
  const text = words.filter((word) => word !== undefined).join(" ").trim();
  return text.length === 0 ? null : text;
}

function toRecord(work: z.infer<typeof Work>): SourceRecord {
  const doi = work.doi?.replace(/^https?:\/\/doi\.org\//i, "").toLowerCase() ?? null;
  return {
    source: "openalex",
    id: work.id,
    title: (work.display_name ?? "").replace(/\s+/g, " ").trim(),
    authors: (work.authorships ?? [])
      .map((authorship) => authorship.author?.display_name ?? "")
      .filter((name) => name.length > 0),
    year: work.publication_year ?? null,
    venue: work.primary_location?.source?.display_name ?? null,
    doi,
    url: doi === null ? work.id : `https://doi.org/${doi}`,
    abstract: reconstructAbstract(work.abstract_inverted_index),
  };
}

export function createOpenAlex(
  http: HttpClient,
  options: { apiKey?: string } = {},
): Sources["openalex"] {
  const headers: Record<string, string> =
    options.apiKey === undefined ? {} : { Authorization: `Bearer ${options.apiKey}` };

  return {
    async lookupDoi(doi) {
      const url = `${BASE}/works/doi:${encodeURI(doi)}?select=${SELECT}`;
      const response = await http.get(url, headers);
      if (response.status === 404) return null;
      if (!response.ok) throw new HttpStatusError(response.status, url);
      return toRecord(Work.parse(await response.json()));
    },

    async searchTitle(title, perPage = 3) {
      // Commas, pipes and colons are operators in OpenAlex filter syntax.
      const phrase = title.replace(/[,|:]/g, " ").replace(/\s+/g, " ").trim();
      const url =
        `${BASE}/works?filter=title.search:${encodeURIComponent(phrase)}` +
        `&per-page=${perPage}&select=${SELECT}`;
      const response = await http.get(url, headers);
      if (!response.ok) throw new HttpStatusError(response.status, url);
      return ListResponse.parse(await response.json()).results.map(toRecord);
    },
  };
}
