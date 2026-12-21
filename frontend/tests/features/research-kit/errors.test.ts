import { describe, expect, it } from "vitest";
import {
  RESEARCH_STATES,
  RESEARCH_STATES_WITH_EMPTY,
  ResearchError,
  available,
  defineResearchError,
  isResearchError,
  unavailable,
} from "@/server/research/_kit";

describe("research kit errors", () => {
  it("publishes the shared state unions", () => {
    expect(RESEARCH_STATES).toEqual(["complete", "partial", "unavailable"]);
    expect(RESEARCH_STATES_WITH_EMPTY).toEqual(["complete", "partial", "empty", "unavailable"]);
  });

  it("builds a named typed error that is recognised as ResearchError", () => {
    const SampleError = defineResearchError<"invalid_request" | "not_found">("SampleError");
    const error = new SampleError("invalid_request", "Bad input.", { field: "account" });

    expect(error.name).toBe("SampleError");
    expect(error.code).toBe("invalid_request");
    expect(error.details).toEqual({ field: "account" });
    expect(error).toBeInstanceOf(SampleError);
    expect(error).toBeInstanceOf(ResearchError);
    expect(isResearchError(error)).toBe(true);
    expect(isResearchError(new Error("other"))).toBe(false);
  });

  it("represents provider availability as a state, not an exception", () => {
    expect(available({ ledger: 1 }).status).toBe("available");
    expect(unavailable("Horizon timed out.").status).toBe("unavailable");
  });
});
