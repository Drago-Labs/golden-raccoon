import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createJsonRpcRequester,
  defineEvmFeatureError,
  defineEvmRpcError,
  ethBlockNumber,
  ethCallOrNull,
  EvmRpcError,
} from "@/server/research/_kit";

const SampleRpcError = defineEvmRpcError("SampleRpcError");

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("research kit evmRpc", () => {
  it("builds a named RPC error that extends EvmRpcError", () => {
    const error = new SampleRpcError("limited", "rate_limit", true);
    expect(error.name).toBe("SampleRpcError");
    expect(error.kind).toBe("rate_limit");
    expect(error.retryable).toBe(true);
    expect(error).toBeInstanceOf(SampleRpcError);
    expect(error).toBeInstanceOf(EvmRpcError);
  });

  it("builds a named feature error with kind + retryable", () => {
    const FeatureError = defineEvmFeatureError<"unsupported_network">("FeatureError");
    const error = new FeatureError("Unsupported network", "unsupported_network", false);
    expect(error.name).toBe("FeatureError");
    expect(error.kind).toBe("unsupported_network");
    expect(error.retryable).toBe(false);
  });

  it("posts JSON-RPC and returns the result", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ jsonrpc: "2.0", id: 1, result: "0x10" }),
      ),
    );
    const request = createJsonRpcRequester("https://rpc.example", SampleRpcError, 1_000);
    await expect(ethBlockNumber(request)).resolves.toBe(16n);
  });

  it("maps HTTP 429 to a rate_limit error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 429 })));
    const request = createJsonRpcRequester("https://rpc.example", SampleRpcError, 1_000);
    await expect(request("eth_blockNumber", [])).rejects.toMatchObject({
      name: "SampleRpcError",
      kind: "rate_limit",
      retryable: true,
    });
  });

  it("collapses eth_call reverts to null while propagating rate limits", async () => {
    const request = vi
      .fn()
      .mockRejectedValueOnce(new SampleRpcError("execution reverted", "provider", false))
      .mockRejectedValueOnce(new SampleRpcError("too many", "rate_limit", true));

    await expect(ethCallOrNull(request, "0xabc", "0x", 1n)).resolves.toBeNull();
    await expect(ethCallOrNull(request, "0xabc", "0x", 1n)).rejects.toMatchObject({
      kind: "rate_limit",
    });
  });
});
