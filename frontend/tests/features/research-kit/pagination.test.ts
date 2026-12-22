import { describe, expect, it } from "vitest";
import { nextCursor, resolvePageCursor } from "@/server/research/_kit";

describe("research kit pagination", () => {
  it("advances from the last paging_token and tracks seen cursors", () => {
    const seen = new Set<string>();
    const first = nextCursor([{ paging_token: "a" }, { paging_token: "b" }], seen);

    expect(first).toEqual({ cursor: "b", duplicate: false });
    expect(seen.has("b")).toBe(true);

    const duplicate = nextCursor([{ paging_token: "b" }], seen);
    expect(duplicate).toEqual({ cursor: null, duplicate: true });
  });

  it("treats a missing token as exhausted, not duplicate", () => {
    const seen = new Set<string>();
    expect(nextCursor([], seen)).toEqual({ cursor: null, duplicate: false });
    expect(resolvePageCursor(undefined, seen)).toEqual({
      cursor: null,
      duplicate: false,
      exhausted: true,
    });
  });

  it("flags a repeated paging token as duplicate", () => {
    const seen = new Set<string>(["c1"]);
    expect(resolvePageCursor("c1", seen)).toEqual({
      cursor: null,
      duplicate: true,
      exhausted: false,
    });
  });
});
