/** Source catalogue for the liquidity depth workbench. */
export const en = {
  "page.title": "Liquidity depth workbench",
  "page.description": "Inspect visible depth, price impact across trade sizes, and where coverage ends.",
  "page.intro":
    "A quote describes one proposed size. This workbench describes the shape behind it: visible depth, price impact across a ladder of sizes, and exactly where the data stops. Order-book and constant-product figures are calculated separately and labelled as such, and a venue whose model is not implemented is shown as such rather than approximated. It is informational only — it never creates an executable quote, selects a route, or prepares a transaction.",

  "status.loading": "Analysing venue depth.",
  "status.failed": "Analysis failed: {message}",
  "status.ready": {
    one: "Analysis ready for {count} venue. Coverage is {state}.",
    other: "Analysis ready for {count} venues. Coverage is {state}.",
  },

  "state.idle":
    "No venue snapshot is loaded. Open this workbench from the token table to inspect visible depth and price impact across trade sizes.",
  "state.loading": "Analysing venue depth…",
  "error.title": "The liquidity snapshot could not be analysed.",
  "error.network": "The analysis request could not be completed.",

  "venues.heading": "Venues ({count})",
  "venues.empty": "No venue snapshot was supplied.",
  "venues.label": "Venue",
  "venues.modelAndFee": "{model} · {feeBps} bps fee",
  "venues.pairOnChain": "{base}/{quote} on {chain}",

  "model.orderbook": "Order book",
  "model.constant_product": "Constant product",
  "model.unsupported_model": "Model not implemented",

  "venueState.complete": "complete",
  "venueState.partial": "partial",
  "venueState.unavailable": "unavailable",

  "coverageState.complete": "complete",
  "coverageState.partial": "partial",
  "coverageState.empty": "empty",

  "snapshot.pair": "Pair",
  "snapshot.observed": "Observed",
  "snapshot.ledgerOrBlock": "ledger/block {value}",
  "snapshot.noLedgerOrBlock": "no ledger or block reported",
  "snapshot.bestPrice": "Best visible price",
  "snapshot.visibleDepth": "Visible depth",
  "snapshot.baseUnits": "{amount} {symbol} base units",
  "notDerivable": "Not derivable",

  "ladder.heading": "Capacity by trade size",
  "ladder.empty": "No size was evaluated for this venue.",
  "ladder.caption": "Capacity by trade size on this venue alone. No routing across venues is performed.",
  "ladder.size": "Size ({symbol})",
  "ladder.fillable": "Fillable",
  "ladder.quoteAmount": "{symbol} amount",
  "ladder.effectivePrice": "Effective price",
  "ladder.impact": "Impact",
  "ladder.impactBps": "{bps} bps",
  "ladder.status": "Status",

  "rungStatus.filled": "Covered by the snapshot",
  "rungStatus.partial": "Partly visible",
  "rungStatus.insufficient_depth": "No visible depth",
  "rungStatus.not_modelled": "Not modelled",

  "chart.heading": "Depth curve",
  "chart.note": "Decorative. Every point plotted is a row in the table above.",
  "chart.empty": "There is no depth curve to plot for this venue.",

  "coverage.heading": "Coverage and assumptions",
  "coverage.informational":
    "This workbench is informational. It reports what a snapshot shows and never creates an executable quote, selects a route, or prepares a transaction.",
  "coverage.venues": "Venues",
  "coverage.modelledOf": "{modelled} modelled of {total}",
  "coverage.staleTruncatedUnsupported": "Stale / truncated / unsupported",
  "coverage.qualifications": "Why this venue's figures are qualified",
  "coverage.assumptions": "Assumptions",
} as const;
