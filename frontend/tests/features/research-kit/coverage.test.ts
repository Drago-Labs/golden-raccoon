import { describe, expect, it } from "vitest";
import {
  buildCoverageNotice,
  buildCoverageNoticeWithEmpty,
  coverageMessage,
} from "@/server/research/_kit";

describe("research kit coverage", () => {
  const messages = {
    complete: "Full coverage.",
    partial: "Partial coverage.",
    unavailable: "No coverage.",
  };

  it("picks the notice string for each state", () => {
    expect(coverageMessage("complete", messages)).toBe("Full coverage.");
    expect(coverageMessage("partial", messages)).toBe("Partial coverage.");
    expect(coverageMessage("unavailable", messages)).toBe("No coverage.");
  });

  it("packages structured coverage notices", () => {
    expect(buildCoverageNotice("partial", "Oldest ledger reached: 10.")).toEqual({
      state: "partial",
      note: "Oldest ledger reached: 10.",
    });
    expect(buildCoverageNoticeWithEmpty("empty", "Nothing observed.")).toEqual({
      state: "empty",
      note: "Nothing observed.",
    });
  });
});
