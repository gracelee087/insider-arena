/**
 * Quote grounding.
 *
 * When the model says a cited paper supports a claim, it must return the
 * passage of the abstract it relied on. This module checks, in plain code,
 * that the passage really occurs in the abstract. A quote that cannot be
 * found is treated as unverified, never as support.
 */

/** Shortest quote, in words, that counts as evidence. */
export const MIN_QUOTE_WORDS = 4;

/**
 * Fold typographic variants that differ between sources without changing the
 * wording: curly quotes, dash variants, ligatures (via NFKC), case, spacing.
 */
export function normalizeForGrounding(input: string): string {
  return input
    .normalize("NFKC")
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export type GroundingResult =
  | { grounded: true }
  | { grounded: false; reason: "quote_too_short" | "not_in_source" };

/** True only when the quote occurs word for word in the source text. */
export function checkQuoteGrounding(quote: string, source: string): GroundingResult {
  const normalizedQuote = normalizeForGrounding(quote);
  const wordCount = normalizedQuote.length === 0 ? 0 : normalizedQuote.split(" ").length;
  if (wordCount < MIN_QUOTE_WORDS) {
    return { grounded: false, reason: "quote_too_short" };
  }
  if (!normalizeForGrounding(source).includes(normalizedQuote)) {
    return { grounded: false, reason: "not_in_source" };
  }
  return { grounded: true };
}
