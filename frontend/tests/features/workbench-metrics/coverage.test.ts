import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isWorkbenchId } from "@/server/observability/workbenchMetrics";

const frontendRoot = path.resolve(__dirname, "../../..");
const insightsDir = path.join(frontendRoot, "src/app/api/insights");
const researchDir = path.join(frontendRoot, "src/server/research");

const dirs = (root: string) =>
  readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

function wrappedId(routeFile: string): string | undefined {
  const source = readFileSync(routeFile, "utf8");
  const match = source.match(/export const (?:GET|POST) = withWorkbenchMetrics\(["']([^"']+)["'], handle(?:Get|Post)\);/);
  // The raw handler must not be exported next to the instrumented one.
  if (/export async function (?:GET|POST)\b/.test(source)) return undefined;
  return match?.[1];
}

describe("workbench instrumentation coverage", () => {
  const workbenches = dirs(researchDir);

  it("instruments every insights API route under its own workbench id", () => {
    const routes = dirs(insightsDir);
    expect(routes.length).toBeGreaterThan(80);
    for (const id of routes) {
      expect(isWorkbenchId(id), id).toBe(true);
      expect(wrappedId(path.join(insightsDir, id, "route.ts")), id).toBe(id);
    }
  });

  it("instruments the operator-only provider schema drift workbench", () => {
    expect(wrappedId(path.join(frontendRoot, "src/app/api/ops/provider-schema-drift/route.ts"))).toBe("provider-schema-drift");
  });

  it("covers every research workbench service", () => {
    const instrumented = new Set([...dirs(insightsDir), "provider-schema-drift"]);
    expect(workbenches.filter((id) => !instrumented.has(id))).toEqual([]);
  });
});
