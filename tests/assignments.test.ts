import type { Assignment } from "@ovok/core";
import { describe, expect, it } from "vitest";

import { extensionEnds, lastBy } from "../src/lib/assignments";

const early = { id: "early", endsAt: "2026-12-25T14:00:00Z", latestEndsAt: "2026-12-25T16:00:00Z" } as Assignment;
const late = { id: "late", endsAt: "2026-12-25T16:00:00+01:00", latestEndsAt: "2026-12-25T15:00:00Z" } as Assignment;

describe("lastBy", () => {
  it("compares ends as times, not as text", () => {
    expect(lastBy("endsAt", [early, late])?.id).toBe("late");
  });

  it("finds the assignment that can be extended furthest", () => {
    expect(lastBy("latestEndsAt", [late, early])?.id).toBe("early");
  });

  it("finds none without assignments", () => {
    expect(lastBy("endsAt", [])).toBeNull();
  });
});

describe("extensionEnds", () => {
  it("offers quarters of an hour and the latest end", () => {
    expect(extensionEnds("2026-12-25T14:00:00Z", "2026-12-25T14:40:00Z")).toEqual([
      "2026-12-25T14:15:00.000Z",
      "2026-12-25T14:30:00.000Z",
      "2026-12-25T14:40:00Z",
    ]);
  });

  it("offers nothing at the latest end", () => {
    expect(extensionEnds("2026-12-25T14:00:00Z", "2026-12-25T14:00:00Z")).toEqual([]);
  });
});
