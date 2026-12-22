import { describe, expect, it } from "vitest";
import { normalizeFunctionSpecs } from "@/server/research/_kit";

describe("research kit spec", () => {
  it("normalizes recorded function lists with alternate field names", () => {
    const functions = normalizeFunctionSpecs([
      {
        name: "balance",
        inputs: [{ name: "id", type: "Address" }],
        outputs: [{ name: "", type: "i128" }],
      },
      {
        func: "decimals",
        parameters: [{ name: "", type_str: "u32" }],
        results: [{ type: "u32" }],
      },
      { notAFunction: true },
    ]);

    expect(functions).toEqual([
      {
        name: "balance",
        inputs: [{ name: "id", type: "Address" }],
        outputs: [{ name: "", type: "i128" }],
      },
      {
        name: "decimals",
        inputs: [{ name: "", type: "u32" }],
        outputs: [{ name: "ret0", type: "u32" }],
      },
    ]);
  });

  it("returns an empty list for non-array payloads", () => {
    expect(normalizeFunctionSpecs(null)).toEqual([]);
    expect(normalizeFunctionSpecs({ functions: [] })).toEqual([]);
  });
});
