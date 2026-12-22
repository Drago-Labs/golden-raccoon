import { describe, expect, it } from "vitest";
import { nextEventCursor, resolveEventCursor } from "@/server/research/_kit";

describe("research kit events", () => {
  it("advances from the last event id and tracks seen cursors", () => {
    const seen = new Set<string>();
    const first = nextEventCursor([{ id: "a" }, { id: "b" }], seen);

    expect(first).toEqual({ cursor: "b", duplicate: false });
    expect(seen.has("b")).toBe(true);

    const duplicate = nextEventCursor([{ id: "b" }], seen);
    expect(duplicate).toEqual({ cursor: null, duplicate: true });
  });

  it("treats a missing cursor as exhausted, not duplicate", () => {
    const seen = new Set<string>();
    expect(nextEventCursor([], seen)).toEqual({ cursor: null, duplicate: false });
    expect(resolveEventCursor(undefined, seen)).toEqual({
      cursor: null,
      duplicate: false,
      exhausted: true,
    });
  });

  it("flags a repeated event cursor as duplicate", () => {
    const seen = new Set<string>(["e1"]);
    expect(resolveEventCursor("e1", seen)).toEqual({
      cursor: null,
      duplicate: true,
      exhausted: false,
    });
  });
});
