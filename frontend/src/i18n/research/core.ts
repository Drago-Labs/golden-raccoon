import { createElement, Fragment, type ReactNode } from "react";
import type { Locale } from "../config";

/**
 * Namespaced message catalogues for the research workbenches.
 *
 * Every workbench owns one namespace, and the shared research components own
 * one more. English is the source catalogue: its keys and its placeholders are
 * the type every other locale is checked against, so a key that is missing from
 * the source, or a placeholder that is not supplied, fails `tsc` rather than
 * rendering a hole at run time.
 */

/** A message whose wording depends on a count. `other` is always required. */
export type PluralMessage = {
  readonly zero?: string;
  readonly one?: string;
  readonly two?: string;
  readonly few?: string;
  readonly many?: string;
  readonly other: string;
};

export type Message = string | PluralMessage;
export type Catalogue = Readonly<Record<string, Message>>;

/**
 * The shape a translated catalogue must have: exactly the source keys. A
 * translation may use a plain string where the source is plural (Turkish does
 * not inflect a noun after a numeral) and the reverse.
 */
export type Translation<Source extends Catalogue> = { readonly [Key in keyof Source]: Message };

type PlaceholderNames<Text extends string> = Text extends `${string}{${infer Name}}${infer Rest}`
  ? Name | PlaceholderNames<Rest>
  : never;

type MessageText<Value> = Value extends string ? Value : Value extends PluralMessage ? Extract<Value[keyof Value], string> : never;

type ParamNames<Value> = PlaceholderNames<MessageText<Value>> | (Value extends string ? never : "count");

/** The interpolation values a message requires. A plural message always needs a numeric `count`. */
export type MessageParams<Value> = {
  readonly [Name in ParamNames<Value>]: Name extends "count" ? (Value extends string ? string | number : number) : string | number;
};

type ParamArgs<Value> = [ParamNames<Value>] extends [never] ? [] : [params: MessageParams<Value>];

/** Renders the text wrapped in a `<tag>…</tag>` pair of a rich message. */
export type RichTags = Readonly<Record<string, (chunk: string) => ReactNode>>;

export type Translator<Source extends Catalogue> = {
  /** The translated message, with `{placeholders}` filled in and the plural form chosen by `count`. */
  <Key extends keyof Source & string>(key: Key, ...args: ParamArgs<Source[Key]>): string;
  /** As above, for a message that wraps part of its text in `<tag>…</tag>` pairs. */
  rich<Key extends keyof Source & string>(key: Key, tags: RichTags, ...args: ParamArgs<Source[Key]>): ReactNode;
  readonly locale: Locale;
};

export type ResearchNamespace<Source extends Catalogue = Catalogue> = {
  readonly name: string;
  readonly catalogues: { readonly en: Source } & { readonly [Key in Exclude<Locale, "en">]?: Translation<Source> };
};

export type NamespaceKey<Namespace> = Namespace extends ResearchNamespace<infer Source> ? keyof Source & string : never;

export function defineNamespace<Source extends Catalogue>(
  name: string,
  en: Source,
  translations: { readonly [Key in Exclude<Locale, "en">]?: Translation<Source> } = {},
): ResearchNamespace<Source> {
  return { name, catalogues: { en, ...translations } };
}

const PLACEHOLDER = /\{(\w+)\}/g;
const RICH_TAG = /<(\w+)>([\s\S]*?)<\/\1>/g;

/** The placeholder names a message uses, across every plural form. */
export function placeholdersOf(message: Message): string[] {
  const texts = typeof message === "string" ? [message] : Object.values(message);
  const names = new Set<string>();
  for (const text of texts) for (const match of text.matchAll(PLACEHOLDER)) names.add(match[1]);
  return [...names].sort();
}

/** The rich-text tag names a message uses, across every plural form. */
export function richTagsOf(message: Message): string[] {
  const texts = typeof message === "string" ? [message] : Object.values(message);
  const names = new Set<string>();
  for (const text of texts) for (const match of text.matchAll(RICH_TAG)) names.add(match[1]);
  return [...names].sort();
}

const pluralRules = new Map<Locale, Intl.PluralRules>();

function pluralCategory(locale: Locale, count: number) {
  let rules = pluralRules.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(locale);
    pluralRules.set(locale, rules);
  }
  return rules.select(count);
}

type Params = Readonly<Record<string, string | number>>;

function resolve(namespace: ResearchNamespace, locale: Locale, key: string, params?: Params): string {
  const source = namespace.catalogues.en;
  if (!Object.hasOwn(source, key)) throw new Error(`Unknown translation key "${key}" in research namespace "${namespace.name}"`);

  // A namespace without a catalogue for the locale, or a catalogue that lags
  // behind the source, falls back to English rather than rendering a key.
  const translated = locale === "en" ? undefined : namespace.catalogues[locale];
  const message = translated && Object.hasOwn(translated, key) ? translated[key] : source[key];

  const text =
    typeof message === "string" ? message : (message[pluralCategory(locale, Number(params?.count))] ?? message.other);

  return text.replace(PLACEHOLDER, (placeholder, name: string) =>
    params && Object.hasOwn(params, name) ? String(params[name]) : placeholder,
  );
}

function renderRich(text: string, tags: RichTags): ReactNode {
  const nodes: ReactNode[] = [];
  let cursor = 0;

  for (const match of text.matchAll(RICH_TAG)) {
    const [whole, tag, chunk] = match;
    const index = match.index ?? 0;
    if (index > cursor) nodes.push(text.slice(cursor, index));
    const renderTag = Object.hasOwn(tags, tag) ? tags[tag] : undefined;
    nodes.push(createElement(Fragment, { key: index }, renderTag ? renderTag(chunk) : chunk));
    cursor = index + whole.length;
  }

  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

const translators = new WeakMap<ResearchNamespace, Map<Locale, unknown>>();

/**
 * The translator for one namespace in one locale. Safe in server and client
 * components alike; the instance is cached, so it is referentially stable
 * across renders.
 */
export function researchMessages<Source extends Catalogue>(
  namespace: ResearchNamespace<Source>,
  locale: Locale,
): Translator<Source> {
  let byLocale = translators.get(namespace as ResearchNamespace);
  if (!byLocale) {
    byLocale = new Map();
    translators.set(namespace as ResearchNamespace, byLocale);
  }

  const cached = byLocale.get(locale);
  if (cached) return cached as Translator<Source>;

  const translate = (key: string, params?: Params) => resolve(namespace as ResearchNamespace, locale, key, params);
  const translator = Object.assign(translate, {
    rich: (key: string, tags: RichTags, params?: Params) => renderRich(translate(key, params), tags),
    locale,
  }) as unknown as Translator<Source>;

  byLocale.set(locale, translator);
  return translator;
}
