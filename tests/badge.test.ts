import { expect, it } from "vitest";

import { isBadge } from "../src/lib/badge";

const BADGE = "q7Jx-2mVb_Rk9TzLw4NcYs8HdFg3PaEuXi6oCtBv1Mr";

it.each([
  ["a badge", BADGE, true],
  ["a shorter code", BADGE.slice(1), false],
  ["a longer code", `${BADGE}A`, false],
  ["a badge with a line break", `${BADGE}\n`, false],
  ["a link of the same length", "https://example.org/a-card-with-43-lettersx", false],
])("tells whether %s is a badge", (_, scannedText, expected) => {
  expect(isBadge(scannedText)).toBe(expected);
});
