/**
 * The catalogue of workbenches a comparison may run.
 *
 * This file has no server dependency on purpose: the page lists these entries
 * as checkboxes, and the adapters in `workbenches.ts` read them back by id, so
 * the browser and the service can never disagree about what is selectable.
 */
import type { WorkbenchId } from "./schema";

export type WorkbenchDescriptor = {
  id: WorkbenchId;
  label: string;
  /**
   * How the workbench's evidence relates to the shared window: stamped at an
   * instant, or read over the shared ledger range.
   */
  basis: "instant" | "ledger_range";
  description: string;
};

export const SELECTABLE_WORKBENCHES: ReadonlyArray<WorkbenchDescriptor> = [
  {
    id: "stellar-holders",
    label: "Holder distribution",
    basis: "instant",
    description: "Issued supply, holder count and top-holder shares at one ledger. Classic Stellar assets only.",
  },
  {
    id: "issuance-ledger",
    label: "Issuance ledger",
    basis: "ledger_range",
    description: "Mint and burn operations over the shared ledger range. Classic Stellar assets on the same network only.",
  },
];
