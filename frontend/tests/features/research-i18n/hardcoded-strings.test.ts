import { describe, expect, it } from "vitest";
import { researchNamespaces } from "@/i18n/research/registry";
import { isUtilityClassList, namespaceFiles, read, relative, scanSource, type Finding } from "./scan";

/**
 * Strings the scan may meet that are not language: they read the same in every
 * locale, so a catalogue entry for them would only add noise. Keep this list
 * short, and give every entry a reason.
 */
const NON_LINGUISTIC: ReadonlyArray<{ text: string | RegExp; reason: string }> = [
  { text: "en-US", reason: "BCP 47 tag passed to Intl number formatting of data values" },
  { text: /^var\(--[a-z-]+\)$/, reason: "CSS custom property reference" },
  { text: /^(application|text)\/[a-z+.-]+$/, reason: "MIME type" },
  { text: /^(Public Global Stellar|Test SDF) Network ; September 2015$/, reason: "Stellar network passphrase, a protocol constant" },
];

const allow = (text: string) =>
  NON_LINGUISTIC.some((entry) => (typeof entry.text === "string" ? entry.text === text : entry.text.test(text)));

function scan(entry: (typeof researchNamespaces)[number]): Finding[] {
  const catalogueKeys = new Set(Object.keys(entry.namespace.catalogues.en));
  return namespaceFiles(entry).flatMap((file) => scanSource(relative(file), read(file), { catalogueKeys, allow }));
}

const describeFindings = (findings: Finding[]) =>
  findings.map((finding) => `${finding.file}:${finding.line} ${finding.reason}: ${JSON.stringify(finding.text)}`).join("\n");

describe("hard-coded strings scan", () => {
  it("flags JSX text, user-facing attributes, rendered strings and prose", () => {
    const source = `
      "use client";
      import { useState } from "react";
      const statusLabel = { ok: "fine", bad: "status.bad" };
      const cell = "px-3 py-2 text-left";
      export function Example({ ready, count }: { ready: boolean; count: number }) {
        const [mode] = useState<"idle" | "busy">("idle");
        const summary = \`\${count} rows\`;
        const failure = { code: "network_error", message: "The request could not be completed." };
        if (mode === "busy") return null;
        return (
          <section aria-label="Results" className="rounded border" data-testid="example" title={t("title")}>
            <h2>Heading text</h2>
            <p className={cell}>{ready ? "yes" : t("no")}</p>
            <p>{summary} {failure.message} {statusLabel.ok} {t(\`state.\${mode}\`)}</p>
            {" · "}
          </section>
        );
      }
    `;

    const findings = scanSource("Example.tsx", source, { catalogueKeys: new Set(["status.bad"]) });

    expect(findings.map((finding) => finding.text).sort()).toEqual(
      ["Heading text", "Results", "The request could not be completed.", "fine", "yes", "{} rows"].sort(),
    );
  });

  it("tells utility-class lists from lower-case prose", () => {
    expect(isUtilityClassList("rounded-xl border border-dashed px-4 py-6 text-sm")).toBe(true);
    expect(isUtilityClassList("border-white/15 hover:border-white/30")).toBe(true);
    expect(isUtilityClassList("no ledger or block reported")).toBe(false);
    expect(isUtilityClassList("no cross-links were recorded")).toBe(false);
  });
});

describe("research components", () => {
  const shared = researchNamespaces.filter((entry) => entry.kind === "shared");
  const workbenches = researchNamespaces.filter((entry) => entry.kind === "workbench");

  it("registers the shared research components", () => {
    expect(shared.map((entry) => entry.slug)).toEqual(["_kit"]);
    expect(namespaceFiles(shared[0]).length).toBeGreaterThan(0);
  });

  it.each(shared.map((entry) => [entry.slug, entry] as const))(
    "shared components in %s contain no hard-coded user-facing strings",
    (_slug, entry) => {
      const findings = scan(entry);
      expect(findings, describeFindings(findings)).toEqual([]);
    },
  );

  it.each(workbenches.map((entry) => [entry.slug, entry] as const))(
    "the %s workbench contains no hard-coded user-facing strings",
    (_slug, entry) => {
      const findings = scan(entry);
      expect(findings, describeFindings(findings)).toEqual([]);
    },
  );
});
