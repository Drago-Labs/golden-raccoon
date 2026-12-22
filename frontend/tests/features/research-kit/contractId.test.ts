import { describe, expect, it } from "vitest";
import { isValidContractId } from "@/server/research/_kit";

describe("research kit contractId", () => {
  it("accepts a checksummed C-prefixed contract id and rejects other shapes", () => {
    expect(isValidContractId("CADQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQP5KR")).toBe(true);
    expect(isValidContractId("CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFCT4")).toBe(true);
    expect(isValidContractId("CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA")).toBe(false);
    expect(isValidContractId("not-a-contract")).toBe(false);
    expect(isValidContractId("")).toBe(false);
  });
});
