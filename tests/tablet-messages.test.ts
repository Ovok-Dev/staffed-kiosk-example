import { OvokAuthenticationError, OvokRateLimitError } from "@ovok/core";
import { expect, it } from "vitest";

import { extensionMessage } from "../src/lib/tablet-messages";

const NOW = Date.parse("2026-12-25T10:00:00Z");
const refusal = { type: null, message: "refused", traceId: null, requestId: null, fieldErrors: [] };

it("says that an extension needs the caregiver's own badge", () => {
  const notTheirs = new OvokAuthenticationError({ ...refusal, status: 401, code: "CAREGIVER_BADGE_INVALID", retryAfterMs: null });
  expect(extensionMessage(notTheirs, NOW)).toBe("This is not your badge, or it was withdrawn.");
});

it("points to the badge while PINs are locked", () => {
  const locked = new OvokRateLimitError({ ...refusal, status: 429, code: "MACHINE_PIN_LOCKED", retryAfterMs: 900_000 });
  expect(extensionMessage(locked, NOW)).toContain("A badge still works.");
});
