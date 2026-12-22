"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Locale } from "../config";
import { researchMessages, type Catalogue, type ResearchNamespace, type Translator } from "./core";

const ResearchLocaleContext = createContext<Locale>("en");

/**
 * Hands the request locale, resolved once on the server, to the client
 * components of a workbench. Without a provider every component renders the
 * English source catalogue.
 */
export function ResearchLocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <ResearchLocaleContext.Provider value={locale}>{children}</ResearchLocaleContext.Provider>;
}

export function useResearchLocale(): Locale {
  return useContext(ResearchLocaleContext);
}

/** The translator for a namespace in the locale of the surrounding workbench. */
export function useResearchMessages<Source extends Catalogue>(namespace: ResearchNamespace<Source>): Translator<Source> {
  return researchMessages(namespace, useContext(ResearchLocaleContext));
}
