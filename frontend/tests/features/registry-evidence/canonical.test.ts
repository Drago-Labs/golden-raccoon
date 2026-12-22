import { describe, expect, it } from "vitest";
import { EvidenceBundleError, canonicalizeEvidenceJson } from "@/lib/stellar/evidenceDigest";

describe("evidence canonical JSON", () => {
  it("sorts object members and removes insignificant whitespace", () => {
    expect(canonicalizeEvidenceJson({ b: 1, a: { d: [true, null, "x"], c: 2 } })).toBe('{"a":{"c":2,"d":[true,null,"x"]},"b":1}');
  });

  it("is independent of member insertion order", () => {
    const left = canonicalizeEvidenceJson({ sources: [{ url: "u", label: "l" }], missingData: [] });
    const right = canonicalizeEvidenceJson({ missingData: [], sources: [{ label: "l", url: "u" }] });
    expect(left).toBe(right);
  });

  it("keeps array order, which is significant", () => {
    expect(canonicalizeEvidenceJson([2, 1])).not.toBe(canonicalizeEvidenceJson([1, 2]));
  });

  it("orders keys by UTF-16 code units, not by locale or code point", () => {
    // U+1F600 is encoded as D83D DE00, which sorts before U+FFEE in UTF-16.
    expect(canonicalizeEvidenceJson({ "\uffee": 1, "\u{1f600}": 2, Z: 3, a: 4, "é": 5 })).toBe(
      '{"Z":3,"a":4,"é":5,"\u{1f600}":2,"\uffee":1}',
    );
  });

  it("serialises numbers and strings as ECMAScript does", () => {
    expect(canonicalizeEvidenceJson([1.0, -0, 0.1, 1e21, 1e-7, 1250000.5])).toBe("[1,0,0.1,1e+21,1e-7,1250000.5]");
    expect(canonicalizeEvidenceJson('a"b\\c\n\u0001é✓')).toBe('"a\\"b\\\\c\\n\\u0001é✓"');
  });

  it("omits undefined object members like JSON.stringify", () => {
    expect(canonicalizeEvidenceJson({ a: undefined, b: 1 })).toBe('{"b":1}');
  });

  it.each([
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["undefined array item", [undefined]],
    ["bigint", BigInt(1)],
    ["Date", new Date(0)],
    ["function", () => 1],
    ["unpaired surrogate", "\ud83d"],
    ["unpaired surrogate key", { "\udc00": 1 }],
  ])("rejects %s instead of coercing it", (_name, value) => {
    expect(() => canonicalizeEvidenceJson(value)).toThrow(EvidenceBundleError);
  });

  it("rejects excessive nesting", () => {
    let nested: unknown = 1;
    for (let depth = 0; depth < 80; depth += 1) nested = [nested];
    expect(() => canonicalizeEvidenceJson(nested)).toThrow(/nested deeper/);
  });
});
