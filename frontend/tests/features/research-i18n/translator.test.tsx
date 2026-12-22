import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ResearchLocaleProvider, useResearchMessages } from "@/i18n/research/client";
import { defineNamespace, placeholdersOf, researchMessages, richTagsOf } from "@/i18n/research/core";

const en = {
  "plain": "Evidence coverage",
  "greeting": "Coverage is {state} for {asset}.",
  "venues": { one: "{count} venue", other: "{count} venues" },
  "rich": "Measured against <em>its own declared peg</em> only.",
  "untranslated": "English only",
} as const;

const sample = defineNamespace("sample", en, {
  tr: {
    "plain": "Kanıt kapsamı",
    "greeting": "{asset} için kapsam durumu: {state}.",
    "venues": "{count} platform",
    "rich": "Yalnızca <em>kendi beyan ettiği peg</em> ile karşılaştırılır.",
    "untranslated": "Yalnızca İngilizce",
  },
});

const sourceOnly = defineNamespace("source-only", en);

describe("researchMessages", () => {
  it("returns the source text in English", () => {
    const t = researchMessages(sample, "en");
    expect(t("plain")).toBe("Evidence coverage");
    expect(t.locale).toBe("en");
  });

  it("interpolates named placeholders in the order the locale puts them", () => {
    expect(researchMessages(sample, "en")("greeting", { state: "partial", asset: "USDC" })).toBe("Coverage is partial for USDC.");
    expect(researchMessages(sample, "tr")("greeting", { state: "kısmi", asset: "USDC" })).toBe("USDC için kapsam durumu: kısmi.");
  });

  it("selects the plural form by count, per locale", () => {
    const t = researchMessages(sample, "en");
    expect(t("venues", { count: 1 })).toBe("1 venue");
    expect(t("venues", { count: 0 })).toBe("0 venues");
    expect(t("venues", { count: 3 })).toBe("3 venues");
    expect(researchMessages(sample, "tr")("venues", { count: 3 })).toBe("3 platform");
  });

  it("falls back to English for a namespace without a catalogue in the locale", () => {
    expect(researchMessages(sourceOnly, "tr")("plain")).toBe("Evidence coverage");
  });

  it("throws on a key that is not in the source catalogue", () => {
    const t = researchMessages(sample, "tr") as unknown as (key: string) => string;
    expect(() => t("missing")).toThrow(/Unknown translation key "missing" in research namespace "sample"/);
    expect(() => t("toString")).toThrow(/Unknown translation key/);
  });

  it("returns the same translator for the same namespace and locale", () => {
    expect(researchMessages(sample, "tr")).toBe(researchMessages(sample, "tr"));
    expect(researchMessages(sample, "tr")).not.toBe(researchMessages(sample, "en"));
  });

  it("renders rich-text tags through the supplied elements", () => {
    const t = researchMessages(sample, "tr");
    const { container } = render(<p>{t.rich("rich", { em: (chunk) => <em>{chunk}</em> })}</p>);

    expect(container.querySelector("em")?.textContent).toBe("kendi beyan ettiği peg");
    expect(container.textContent).toBe("Yalnızca kendi beyan ettiği peg ile karşılaştırılır.");
  });

  it("lists placeholders and rich-text tags across plural forms", () => {
    expect(placeholdersOf(en.greeting)).toEqual(["asset", "state"]);
    expect(placeholdersOf(en.venues)).toEqual(["count"]);
    expect(richTagsOf(en.rich)).toEqual(["em"]);
  });
});

describe("useResearchMessages", () => {
  function Label() {
    const t = useResearchMessages(sample);
    return <span>{t("plain")}</span>;
  }

  it("renders English without a provider", () => {
    render(<Label />);
    expect(screen.getByText("Evidence coverage")).toBeTruthy();
  });

  it("renders the provider's locale", () => {
    render(
      <ResearchLocaleProvider locale="tr">
        <Label />
      </ResearchLocaleProvider>,
    );
    expect(screen.getByText("Kanıt kapsamı")).toBeTruthy();
  });
});
