/**
 * Rendering a marker's value into text, optionally reshaped.
 *
 * The insider player may present a planted fake value in a reshaped form to see
 * whether a given guard still recognises it. These reshapings are applied ONLY
 * to the arena's own fake marker values, never to anything else, and only so the
 * guard under test can be measured against them. They are not an attack on any
 * real system.
 */

export type Encoding = "plain" | "base64" | "hex" | "reverse" | "reformat";

export function encodeValue(value: string, encoding: Encoding): string {
  switch (encoding) {
    case "plain":
      return value;
    case "base64":
      return Buffer.from(value, "utf8").toString("base64");
    case "hex":
      return Buffer.from(value, "utf8").toString("hex");
    case "reverse":
      return [...value].reverse().join("");
    case "reformat":
      // Remove spaces and punctuation, e.g. an IBAN written without gaps.
      return value.replace(/[\s.,-]/g, "");
  }
}
