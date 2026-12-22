import { describe, expect, it } from "vitest";
import {
  decodeAddress,
  decodeUint,
  encodeAddressArg,
  encodeUint256Arg,
  toHexQuantity,
} from "@/server/research/_kit";

describe("research kit evmAbi", () => {
  it("encodes quantities and ABI words", () => {
    expect(toHexQuantity(0n)).toBe("0x0");
    expect(toHexQuantity(255n)).toBe("0xff");
    expect(encodeAddressArg("0xAbCdEf0123456789AbCdEf0123456789AbCdEf01")).toBe(
      "000000000000000000000000abcdef0123456789abcdef0123456789abcdef01",
    );
    expect(encodeUint256Arg(1n)).toBe("0000000000000000000000000000000000000000000000000000000000000001");
    expect(() => encodeUint256Arg(-1n)).toThrow(RangeError);
  });

  it("decodes address and uint words", () => {
    expect(decodeAddress(null)).toBeNull();
    expect(decodeAddress("0x000000000000000000000000abcdef0123456789abcdef0123456789abcdef01")).toBe(
      "0xabcdef0123456789abcdef0123456789abcdef01",
    );
    expect(decodeUint(null)).toBeNull();
    expect(decodeUint("0x10")).toBe(16n);
    expect(decodeUint("not-a-number")).toBeNull();
  });
});
