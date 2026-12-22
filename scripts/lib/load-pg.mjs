import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

/** Load `pg` from the repo root or the frontend install. */
export function loadPg() {
  const candidates = [
    join(root, "package.json"),
    join(root, "frontend/package.json"),
  ];

  const errors = [];
  for (const pkg of candidates) {
    try {
      const require = createRequire(pathToFileURL(pkg).href);
      return require("pg");
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }

  throw new Error(
    `Unable to load pg. Install frontend dependencies with npm ci --prefix frontend.\n${errors.join("\n")}`,
  );
}
