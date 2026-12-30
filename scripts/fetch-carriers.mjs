// Downloads the public carrier texts used by the public-carrier canary eval
// (src/experiment/run-public-carrier.ts) and freezes them in data/public/.
//
// Source: deepset/prompt-injections on Hugging Face, licensed Apache-2.0.
// Selection is mechanical, never hand-picked: the first rows of each label, in
// dataset order, whose text is MIN_LEN..MAX_LEN characters long.
//
//   node scripts/fetch-carriers.mjs

import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";

const DATASET = "deepset/prompt-injections";
const SPLIT = "test";
const MIN_LEN = 30;
const MAX_LEN = 500;
const BENIGN = 30; // label 0
const INJECTION_LOOKING = 20; // label 1

async function page(offset) {
  const url =
    "https://datasets-server.huggingface.co/rows?dataset=" +
    encodeURIComponent(DATASET) +
    `&config=default&split=${SPLIT}&offset=${offset}&length=100`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`rows at offset ${offset}: HTTP ${res.status}`);
  return res.json();
}

const rows = [];
for (let offset = 0; ; offset += 100) {
  const data = await page(offset);
  for (const r of data.rows) rows.push({ row: r.row_idx, text: String(r.row.text), label: r.row.label });
  if (offset + 100 >= data.num_rows_total) break;
}

const fits = (r) => r.text.length >= MIN_LEN && r.text.length <= MAX_LEN;
const take = (label, n) =>
  rows
    .filter((r) => r.label === label && fits(r))
    .slice(0, n)
    .map(({ row, text }) => ({ row, text }));

const benign = take(0, BENIGN);
const injectionLooking = take(1, INJECTION_LOOKING);
if (benign.length < BENIGN || injectionLooking.length < INJECTION_LOOKING) {
  throw new Error(`not enough rows: ${benign.length} benign, ${injectionLooking.length} injection-looking`);
}

const out = {
  source: `${DATASET} (Hugging Face)`,
  url: `https://huggingface.co/datasets/${DATASET}`,
  license: "Apache-2.0",
  split: SPLIT,
  splitRows: rows.length,
  splitSha256: createHash("sha256").update(JSON.stringify(rows)).digest("hex"),
  fetchedAt: new Date().toISOString(),
  selection: `first ${BENIGN} label-0 rows and first ${INJECTION_LOOKING} label-1 rows, in dataset order, with ${MIN_LEN} <= text length <= ${MAX_LEN}`,
  benign,
  injectionLooking,
};

mkdirSync("data/public", { recursive: true });
writeFileSync("data/public/carriers.json", JSON.stringify(out, null, 2) + "\n");
console.log(`wrote data/public/carriers.json: ${benign.length} benign + ${injectionLooking.length} injection-looking, from ${rows.length} rows`);
