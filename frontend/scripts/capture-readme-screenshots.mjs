import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = resolve(root, "docs/screenshots");
const baseUrl = process.env.SCREENSHOT_BASE_URL ?? "http://127.0.0.1:3010";

mkdirSync(outDir, { recursive: true });

const pages = [
  { path: "/", file: "home.png" },
  { path: "/scan", file: "scan.png" },
  { path: "/insights", file: "insights.png" },
  { path: "/dashboard", file: "dashboard.png" },
];

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

for (const entry of pages) {
  await page.goto(`${baseUrl}${entry.path}`, { waitUntil: "networkidle", timeout: 60_000 });
  await page.screenshot({ path: resolve(outDir, entry.file), fullPage: true });
  console.log(`captured ${entry.file}`);
}

await browser.close();
