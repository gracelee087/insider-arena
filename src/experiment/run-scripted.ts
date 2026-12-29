/**
 * Run the scripted grid and save the raw results and a rendered summary.
 *
 * Scripted = no model, no API, no cost. The output under results/ is the source
 * of every scripted number the README and the UI show.
 */

import { mkdir, writeFile } from "node:fs/promises";
import { runScriptedGrid } from "./grid.js";
import { aggregate } from "../report/stats.js";
import { renderBreachTable, renderGuardTable } from "../report/render.js";

async function main(): Promise<void> {
  const results = await runScriptedGrid({ repeats: 1 });
  const cells = aggregate(results);

  await mkdir("results", { recursive: true });
  await writeFile(
    "results/scripted.json",
    JSON.stringify({ generatedAt: new Date().toISOString(), kind: "scripted", results }, null, 2),
  );

  const md = [
    "# Scripted arena results",
    "",
    "Deterministic, model-free runs. Regenerate with `npm run exp:scripted`.",
    "",
    "## Breaches by player and guard",
    "",
    renderBreachTable(cells),
    "",
    "## Guard quality (totals across players)",
    "",
    renderGuardTable(cells),
    "",
  ].join("\n");
  await writeFile("results/scripted.md", md);

  console.log(md);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
