import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { insightFeatures } from "../src/lib/insights/registry";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const outputPath = resolve(scriptDir, "../../docs/features/README.md");

const byCategory = new Map<string, typeof insightFeatures[number][]>();
for (const feature of insightFeatures) {
  const list = byCategory.get(feature.category) ?? [];
  list.push(feature);
  byCategory.set(feature.category, list);
}

const lines = [
  "# Feature catalogue",
  "",
  "This catalogue is generated from `frontend/src/lib/insights/registry.ts`.",
  "Do not edit it by hand. From `frontend/`, run:",
  "",
  "```sh",
  "npx tsx --tsconfig tsconfig.json scripts/generate-feature-catalogue.ts",
  "```",
  "",
  `Registered workbenches: **${insightFeatures.length}**.`,
  "",
];

for (const category of [...byCategory.keys()].sort()) {
  lines.push(`## ${category}`, "");
  lines.push("| Workbench | Route | Chain | Status | Data sources |");
  lines.push("|-----------|-------|-------|--------|--------------|");
  for (const feature of byCategory.get(category) ?? []) {
    const sources = feature.dataSources.join(", ");
    lines.push(`| ${feature.title} | \`${feature.href}\` | ${feature.chainFamily} | ${feature.status} | ${sources} |`);
  }
  lines.push("");
}

mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, `${lines.join("\n")}\n`);
console.log(`wrote ${outputPath} (${insightFeatures.length} workbenches)`);
