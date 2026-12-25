import { OvokNotFoundError } from "@ovok/core";
import { expect, it, vi } from "vitest";

import { messageFor } from "../src/lib/messages";

vi.mock("../src/lib/ovok", () => ({ SignedOutError: class extends Error {} }));
vi.mock("../src/lib/patients", () => ({ RegisterError: class extends Error {} }));

it("tells a nurse from another project that the station is not theirs", () => {
  const notListed = new OvokNotFoundError({
    status: 404,
    code: "login_project_not_listed",
    message: "No project on the list of this sign-in has that tenant code.",
    type: null,
    traceId: null,
    requestId: null,
    retryAfterMs: null,
    fieldErrors: [],
  });
  expect(messageFor(notListed)).toBe("Your account is not in this station's project.");
});
