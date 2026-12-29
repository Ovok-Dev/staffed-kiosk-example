import {
  type CaregiverSession,
  type MachineIdentity,
  OvokAuthenticationError,
  OvokConflictError,
  OvokConnectionError,
  type OvokErrorDetails,
  OvokPermissionError,
  OvokRateLimitError,
  OvokServiceError,
  type SessionChangeListener,
} from "@ovok/core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createTablet, type Tablet, type TabletClient } from "../src/lib/tablet";

const PIN = "048213";
const BADGE = "q7Jx-2mVb_Rk9TzLw4NcYs8HdFg3PaEuXi6oCtBv1Mr";
const SETUP_CODE = "ABCD-EFGH-JKLM";
const NOW = Date.parse("2026-12-25T10:00:00Z");

const machine = { id: "m1", name: "Tablet room 12", kind: "caregiver" } as MachineIdentity;
const session = {
  machine,
  patientId: "p1",
  assignments: [],
  profile: { reference: "Practitioner/cara", display: null },
} as unknown as CaregiverSession;

function details(status: number | null, code: string | null, retryAfterMs: number | null = null): OvokErrorDetails {
  return { status, code, retryAfterMs, type: null, message: "refused", traceId: null, requestId: null, fieldErrors: [] };
}

function fakeOvok() {
  let tell: SessionChangeListener = () => {};
  const client = {
    auth: {
      machine: {
        identity: vi.fn(async (): Promise<MachineIdentity | null> => machine),
        enroll: vi.fn(async (_: { setupCode: string }) => ({ machine })),
        forget: vi.fn(async () => {}),
        loginWithPin: vi.fn(async (_: { pin: string }) => {
          tell(session);
          return session;
        }),
        loginWithBadge: vi.fn(async (_: { badge: string }) => {
          tell(session);
          return session;
        }),
      },
      logout: vi.fn(async (): Promise<unknown> => tell(null)),
    },
    session: {
      current: vi.fn(async () => null),
      onChange: (listener: SessionChangeListener) => {
        tell = listener;
        return () => {};
      },
    },
  } satisfies TabletClient;
  return { client, endSession: () => tell(null) };
}

let ovok: ReturnType<typeof fakeOvok>;
let lines: string[];
let tablet: Tablet;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  ovok = fakeOvok();
  lines = [];
  tablet = createTablet(ovok.client, (line) => lines.push(line));
});

describe("PIN sign-in", () => {
  beforeEach(() => tablet.start());

  it("opens the shift", async () => {
    await tablet.signInWithPin(PIN);
    expect(tablet.state()).toEqual({ name: "shift", session });
  });

  it.each([
    ["a wrong PIN", new OvokAuthenticationError(details(401, "CAREGIVER_PIN_INVALID")), "wrong-pin"],
    ["no assignment", new OvokPermissionError(details(403, "CAREGIVER_NOT_ASSIGNED")), "not-assigned"],
    ["sign-in turned off", new OvokPermissionError(details(403, null)), "account-unsuitable"],
    ["a policy too wide", new OvokConflictError(details(409, "CAREGIVER_ACCESS_TOO_WIDE")), "account-unsuitable"],
    ["an archived patient", new OvokConflictError(details(409, "MACHINE_PATIENT_ARCHIVED")), "patient-unavailable"],
    ["no connection", new OvokConnectionError(details(null, null)), "offline"],
    ["a server fault", new OvokServiceError(details(503, null)), "try-later"],
    ["too many requests from one address", new OvokRateLimitError(details(429, null, 5_000)), "try-later"],
    ["anything else", new Error("unexpected"), "try-later"],
  ])("explains %s", async (_, failure, notice) => {
    ovok.client.auth.machine.loginWithPin.mockRejectedValue(failure);
    await tablet.signInWithPin(PIN);
    expect(tablet.state()).toEqual({ name: "signed-out", notice });
  });

  it("never sends a refused PIN again", async () => {
    const wrongPin = new OvokAuthenticationError(details(401, "CAREGIVER_PIN_INVALID"));
    ovok.client.auth.machine.loginWithPin.mockRejectedValue(wrongPin);
    await tablet.signInWithPin(PIN);
    await vi.runAllTimersAsync();
    expect(ovok.client.auth.machine.loginWithPin).toHaveBeenCalledTimes(1);
  });

  it("locks until the time Ovok names", async () => {
    const locked = new OvokRateLimitError(details(429, "MACHINE_PIN_LOCKED", 900_000));
    ovok.client.auth.machine.loginWithPin.mockRejectedValue(locked);
    await tablet.signInWithPin(PIN);
    expect(tablet.state()).toEqual({ name: "locked", until: NOW + 900_000, notice: null });
  });

  it.each(["MACHINE_CREDENTIAL_INVALID", "machine_not_set_up"])("asks for a new set-up after %s", async (code) => {
    ovok.client.auth.machine.loginWithPin.mockRejectedValue(new OvokAuthenticationError(details(401, code)));
    await tablet.signInWithPin(PIN);
    expect(tablet.state()).toEqual({ name: "needs-set-up", notice: "removed", isReplacing: false });
  });
});

describe("badge sign-in", () => {
  beforeEach(() => tablet.start());

  it("opens the shift", async () => {
    await tablet.signInWithBadge(BADGE);
    expect(tablet.state()).toEqual({ name: "shift", session });
  });

  it.each([
    ["an unknown or withdrawn badge", new OvokAuthenticationError(details(401, "CAREGIVER_BADGE_INVALID")), "badge-refused"],
    ["no assignment", new OvokPermissionError(details(403, "CAREGIVER_NOT_ASSIGNED")), "not-assigned"],
  ])("explains %s", async (_, failure, notice) => {
    ovok.client.auth.machine.loginWithBadge.mockRejectedValue(failure);
    await tablet.signInWithBadge(BADGE);
    expect(tablet.state()).toEqual({ name: "signed-out", notice });
  });

  it("works while PINs are locked", async () => {
    const locked = new OvokRateLimitError(details(429, "MACHINE_PIN_LOCKED", 900_000));
    ovok.client.auth.machine.loginWithPin.mockRejectedValue(locked);
    await tablet.signInWithPin(PIN);
    await tablet.signInWithBadge(BADGE);
    expect(tablet.state()).toEqual({ name: "shift", session });
  });
});

describe("set-up", () => {
  beforeEach(() => {
    ovok.client.auth.machine.identity.mockResolvedValue(null);
    return tablet.start();
  });

  it("leads to the sign-in screen", async () => {
    await tablet.setUp(SETUP_CODE);
    expect(tablet.state()).toEqual({ name: "signed-out", notice: null });
  });

  it("explains a used or expired code", async () => {
    const refused = new OvokAuthenticationError(details(401, "MACHINE_SETUP_CODE_INVALID"));
    ovok.client.auth.machine.enroll.mockRejectedValue(refused);
    await tablet.setUp(SETUP_CODE);
    expect(tablet.state()).toEqual({ name: "needs-set-up", notice: "code-refused", isReplacing: false });
  });

  it("forgets the credential of another kind of machine", async () => {
    ovok.client.auth.machine.enroll.mockResolvedValue({ machine: { ...machine, kind: "patient" } as MachineIdentity });
    await tablet.setUp(SETUP_CODE);
    expect(ovok.client.auth.machine.forget).toHaveBeenCalledOnce();
  });
});

describe("the end of a session", () => {
  beforeEach(async () => {
    await tablet.start();
    await tablet.signInWithPin(PIN);
  });

  it("names the reason of a sign-out", async () => {
    await tablet.signOut("idle");
    expect(tablet.state()).toEqual({ name: "signed-out", notice: "idle" });
  });

  it("signs out while Ovok cannot be reached", async () => {
    ovok.client.auth.logout.mockImplementation(async () => {
      ovok.endSession();
      throw new OvokConnectionError(details(null, null));
    });
    await tablet.signOut("handed-over");
    expect(tablet.state()).toEqual({ name: "signed-out", notice: "handed-over" });
  });

  it("says when the session ended by itself", () => {
    ovok.endSession();
    expect(tablet.state()).toEqual({ name: "signed-out", notice: "session-ended" });
  });
});

it("logs no PIN, badge or set-up code", async () => {
  ovok.client.auth.machine.identity.mockResolvedValue(null);
  await tablet.start();
  await tablet.setUp(SETUP_CODE);
  await tablet.signInWithPin(PIN);
  await tablet.signOut("handed-over");
  await tablet.signInWithBadge(BADGE);
  expect(lines.join()).not.toMatch(new RegExp(`${PIN}|${BADGE}|${SETUP_CODE}`));
});
