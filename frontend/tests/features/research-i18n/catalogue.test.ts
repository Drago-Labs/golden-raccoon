import { describe, expect, it } from "vitest";
import { locales } from "@/i18n/config";
import { placeholdersOf, richTagsOf, type Message } from "@/i18n/research/core";
import { researchNamespaces } from "@/i18n/research/registry";
import { collectKeyReferences, namespaceFiles, read, relative } from "./scan";

const translatedLocales = locales.filter((locale) => locale !== "en");
const PLURAL_CATEGORIES = new Set(["zero", "one", "two", "few", "many", "other"]);

const texts = (message: Message) => (typeof message === "string" ? [message] : Object.values(message));

describe("research catalogues", () => {
  it("registers each namespace and each folder once", () => {
    const names = researchNamespaces.map((entry) => entry.namespace.name);
    const slugs = researchNamespaces.map((entry) => entry.slug);

    expect(new Set(names).size).toBe(names.length);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  describe.each(researchNamespaces.map((entry) => [entry.namespace.name, entry] as const))("%s", (_name, entry) => {
    const source = entry.namespace.catalogues.en;
    const sourceKeys = Object.keys(source).sort();

    it("has a well-formed source catalogue", () => {
      expect(sourceKeys.length).toBeGreaterThan(0);

      for (const key of sourceKeys) {
        const message = source[key];
        expect(key, "keys are dot-separated identifiers").toMatch(/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)*$/);
        for (const text of texts(message)) expect(text.trim(), `${key} is empty`).not.toBe("");
        if (typeof message !== "string") {
          expect(Object.keys(message).every((category) => PLURAL_CATEGORIES.has(category)), `${key} plural categories`).toBe(true);
          expect(message.other, `${key} needs an "other" form`).toBeTypeOf("string");
        }
      }
    });

    it.each(translatedLocales)("has no missing and no unknown keys in %s", (locale) => {
      const translation = entry.namespace.catalogues[locale];
      expect(translation, `${entry.namespace.name} has no ${locale} catalogue`).toBeDefined();

      const translatedKeys = Object.keys(translation ?? {}).sort();
      expect(sourceKeys.filter((key) => !translatedKeys.includes(key)), "missing keys").toEqual([]);
      expect(translatedKeys.filter((key) => !sourceKeys.includes(key)), "unknown keys").toEqual([]);
    });

    it.each(translatedLocales)("keeps placeholders and rich-text tags intact in %s", (locale) => {
      const translation = entry.namespace.catalogues[locale] ?? {};

      for (const key of sourceKeys) {
        const message = translation[key];
        if (message === undefined) continue;

        for (const text of texts(message)) expect(text.trim(), `${locale} ${key} is empty`).not.toBe("");
        // A plural source always receives `count`; a translation may leave it
        // out of the sentence, but may not invent a placeholder.
        const expected = placeholdersOf(source[key]);
        const actual = placeholdersOf(message);
        const optional = typeof source[key] === "string" ? [] : ["count"];

        expect(actual.filter((name) => !expected.includes(name)), `${locale} ${key} unknown placeholders`).toEqual([]);
        expect(
          expected.filter((name) => !actual.includes(name) && !optional.includes(name)),
          `${locale} ${key} missing placeholders`,
        ).toEqual([]);
        expect(richTagsOf(message), `${locale} ${key} rich-text tags`).toEqual(richTagsOf(source[key]));

        // Every plural form must carry the same placeholders as its siblings.
        if (typeof message !== "string") {
          for (const form of Object.values(message)) expect(placeholdersOf(form), `${locale} ${key} plural forms`).toEqual(actual);
        }
      }
    });

    it("uses every key and refers to no key that does not exist", () => {
      const literals = new Set<string>();
      const prefixes = new Set<string>();
      const unknown: string[] = [];

      for (const file of namespaceFiles(entry)) {
        const references = collectKeyReferences(file, read(file));
        references.literals.forEach((literal) => literals.add(literal));
        references.prefixes.forEach((prefix) => prefixes.add(prefix));
        for (const { key, line } of references.translatorKeys) {
          if (!Object.hasOwn(source, key)) unknown.push(`${relative(file)}:${line} ${key}`);
        }
      }

      expect(unknown, "keys referenced in code but absent from the catalogue").toEqual([]);

      const dynamic = [...prefixes].filter((prefix) => prefix.endsWith("."));
      for (const prefix of dynamic) {
        expect(sourceKeys.some((key) => key.startsWith(prefix)), `no key starts with "${prefix}"`).toBe(true);
      }

      const unused = sourceKeys.filter((key) => !literals.has(key) && !dynamic.some((prefix) => key.startsWith(prefix)));
      expect(unused, "catalogue keys no component refers to").toEqual([]);
    });
  });
});
