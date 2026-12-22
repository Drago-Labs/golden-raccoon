import type { ResearchNamespace } from "./core";
import { researchKitMessages } from "./catalogues/kit";
import { liquidityDepthMessages } from "./catalogues/liquidity-depth";
import { riskExplanationsMessages } from "./catalogues/risk-explanations";
import { channelContinuityMessages } from "./catalogues/channel-continuity";
import { newsLineageMessages } from "./catalogues/news-lineage";
import { pegObservationsMessages } from "./catalogues/peg-observations";
import { signingInspectorMessages } from "./catalogues/signing-inspector";
import { socialCoordinationMessages } from "./catalogues/social-coordination";
import { exposureMapMessages } from "./catalogues/exposure-map";
import { evidenceCoverageMessages } from "./catalogues/evidence-coverage";
import { reportComparisonMessages } from "./catalogues/report-comparison";

/**
 * Every research namespace that has been extracted into a catalogue.
 *
 * `slug` is the folder the namespace owns under `components/research` (and,
 * for a workbench, under `app/insights`). The catalogue tests walk this list,
 * so a namespace registered here must be complete in every locale it ships and
 * its components must not contain hard-coded user-facing strings.
 *
 * Import a namespace from its own module in application code; this registry
 * pulls in every catalogue and is meant for tooling and tests.
 */
export const researchNamespaces: ReadonlyArray<{ slug: string; kind: "shared" | "workbench"; namespace: ResearchNamespace }> = [
  { slug: "_kit", kind: "shared", namespace: researchKitMessages },
  { slug: "liquidity-depth", kind: "workbench", namespace: liquidityDepthMessages },
  { slug: "risk-explanations", kind: "workbench", namespace: riskExplanationsMessages },
  { slug: "channel-continuity", kind: "workbench", namespace: channelContinuityMessages },
  { slug: "news-lineage", kind: "workbench", namespace: newsLineageMessages },
  { slug: "peg-observations", kind: "workbench", namespace: pegObservationsMessages },
  { slug: "signing-inspector", kind: "workbench", namespace: signingInspectorMessages },
  { slug: "social-coordination", kind: "workbench", namespace: socialCoordinationMessages },
  { slug: "exposure-map", kind: "workbench", namespace: exposureMapMessages },
  { slug: "evidence-coverage", kind: "workbench", namespace: evidenceCoverageMessages },
  { slug: "report-comparison", kind: "workbench", namespace: reportComparisonMessages },
];
