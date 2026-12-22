import { describe, expect, it } from "vitest";
import { classicAssetFor, inputIdentityKey, parseComparisonRequest } from "@/server/research/token-comparison/assetInput";
import { TokenComparisonError } from "@/server/research/token-comparison/errors";
import { TOKEN_COMPARISON_LIMITS } from "@/server/research/token-comparison/limits";
import { AQUA, AQUA_INPUT, EVM_INPUT, EVM_TOKEN, ISSUER_USDC, USDC, USDC_INPUT } from "./fixtures";

function failure(input: unknown): TokenComparisonError {
  try {
    parseComparisonRequest(input);
  } catch (error) {
    if (error instanceof TokenComparisonError) return error;
    throw error;
  }

  throw new Error("Expected the request to be rejected.");
}

describe("token comparison request validation", () => {
  it("accepts two different assets and applies the published defaults", () => {
    const request = parseComparisonRequest({ left: USDC_INPUT, right: AQUA_INPUT });

    expect(request.workbenches).toEqual([]);
    expect(request.maxDataAgeSeconds).toBe(TOKEN_COMPARISON_LIMITS.defaultMaxDataAgeSeconds);
    expect(request.ledgerLookback).toBe(TOKEN_COMPARISON_LIMITS.defaultLedgerLookback);
  });

  it("accepts every identifier form the risk report accepts", () => {
    for (const query of [USDC, "XLM", EVM_TOKEN, "https://dexscreener.com/base/0x2222222222222222222222222222222222222222", ISSUER_USDC]) {
      expect(() => parseComparisonRequest({ left: { query }, right: AQUA_INPUT })).not.toThrow();
    }
  });

  it("rejects identical inputs", () => {
    expect(failure({ left: USDC_INPUT, right: USDC_INPUT }).code).toBe("identical_inputs");
  });

  it("rejects inputs that differ only in spelling of the same asset", () => {
    const lower = { query: ` usdc:${ISSUER_USDC.toLowerCase()} `, chain: "testnet" };

    expect(failure({ left: USDC_INPUT, right: lower }).code).toBe("identical_inputs");
    expect(failure({ left: { query: EVM_TOKEN, chain: "base" }, right: { query: EVM_TOKEN.toUpperCase().replace("0X", "0x"), chain: "base" } }).code).toBe(
      "identical_inputs",
    );
  });

  it("treats the same code on two networks, and the same address on two chains, as different assets", () => {
    expect(() => parseComparisonRequest({ left: USDC_INPUT, right: { query: USDC, chain: "stellar-pubnet" } })).not.toThrow();
    expect(() => parseComparisonRequest({ left: EVM_INPUT, right: { query: EVM_TOKEN, chain: "ethereum" } })).not.toThrow();
  });

  it("rejects a missing side, an empty query and unknown fields", () => {
    expect(failure({ left: USDC_INPUT }).code).toBe("invalid_request");
    expect(failure({ left: USDC_INPUT, right: { query: "   " } }).code).toBe("invalid_request");
    expect(failure({ left: USDC_INPUT, right: AQUA_INPUT, walletAddress: "G..." }).code).toBe("invalid_request");
    expect(failure({ left: { ...USDC_INPUT, query: "x".repeat(261) }, right: AQUA_INPUT }).code).toBe("invalid_request");
  });

  it("rejects a workbench that is not selectable", () => {
    const error = failure({ left: USDC_INPUT, right: AQUA_INPUT, workbenches: ["clawback-history"] });

    expect(error.code).toBe("unsupported_workbench");
    expect(error.message).toContain("stellar-holders");
  });

  it("bounds the window parameters", () => {
    expect(failure({ left: USDC_INPUT, right: AQUA_INPUT, maxDataAgeSeconds: 5 }).code).toBe("invalid_request");
    expect(failure({ left: USDC_INPUT, right: AQUA_INPUT, maxDataAgeSeconds: 86_401 }).code).toBe("invalid_request");
    expect(failure({ left: USDC_INPUT, right: AQUA_INPUT, ledgerLookback: 0 }).code).toBe("invalid_request");
    expect(failure({ left: USDC_INPUT, right: AQUA_INPUT, ledgerLookback: 500_000 }).code).toBe("invalid_request");
  });

  it("deduplicates the selection and puts it in registry order", () => {
    const request = parseComparisonRequest({
      left: USDC_INPUT,
      right: AQUA_INPUT,
      workbenches: ["issuance-ledger", "stellar-holders"],
    });

    expect(request.workbenches).toEqual(["stellar-holders", "issuance-ledger"]);
  });

  it("recognises a classic Stellar asset and nothing else as workbench input", () => {
    expect(classicAssetFor(USDC_INPUT)).toEqual({ code: "USDC", issuer: ISSUER_USDC, network: "stellar-testnet" });
    expect(classicAssetFor({ query: AQUA, chain: "stellar-pubnet" })?.network).toBe("stellar-pubnet");
    expect(classicAssetFor({ query: "XLM", chain: "stellar-testnet" })).toBeNull();
    expect(classicAssetFor({ query: ISSUER_USDC, chain: "stellar-testnet" })).toBeNull();
    expect(classicAssetFor(EVM_INPUT)).toBeNull();
    expect(classicAssetFor({ query: USDC, chain: "base" })).toBeNull();
  });

  it("builds network-qualified identity keys", () => {
    expect(inputIdentityKey(USDC_INPUT)).not.toBe(inputIdentityKey({ query: USDC, chain: "stellar-pubnet" }));
    expect(inputIdentityKey(EVM_INPUT)).toBe(`evm|base|${EVM_TOKEN}`);
  });
});
