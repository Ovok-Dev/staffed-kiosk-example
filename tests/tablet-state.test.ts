import type { CaregiverSession } from "@ovok/core";
import { describe, expect, it } from "vitest";

import { nextTabletState, type TabletEvent, type TabletState } from "../src/lib/tablet-state";

const session = { profile: { reference: "Practitioner/cara", display: null } } as CaregiverSession;
const renewed = { profile: { reference: "Practitioner/carl", display: null } } as CaregiverSession;

const states: Record<TabletState["name"], TabletState> = {
  starting: { name: "starting" },
  "needs-set-up": { name: "needs-set-up", notice: null, isReplacing: false },
  "setting-up": { name: "setting-up", isReplacing: true },
  pin: { name: "pin", notice: null },
  "checking-pin": { name: "checking-pin" },
  locked: { name: "locked", until: 1 },
  shift: { name: "shift", session },
  "signing-out": { name: "signing-out", reason: "idle" },
};

const events: Record<TabletEvent["type"], TabletEvent> = {
  started: { type: "started", isSetUp: true, session: null },
  "set-up-requested": { type: "set-up-requested" },
  "set-up-cancelled": { type: "set-up-cancelled" },
  "set-up-submitted": { type: "set-up-submitted" },
  "set-up-refused": { type: "set-up-refused", notice: "code-refused" },
  "set-up-finished": { type: "set-up-finished" },
  "pin-submitted": { type: "pin-submitted" },
  "pin-refused": { type: "pin-refused", notice: "wrong-pin" },
  "pin-locked": { type: "pin-locked", until: 2 },
  "lock-ended": { type: "lock-ended" },
  "machine-removed": { type: "machine-removed" },
  "signed-in": { type: "signed-in", session: renewed },
  "sign-out-requested": { type: "sign-out-requested", reason: "handed-over" },
  "session-ended": { type: "session-ended" },
};

/** Every legal move; any pair that is missing here must be refused. */
const legal: Record<TabletState["name"], Partial<Record<TabletEvent["type"], TabletState>>> = {
  starting: { started: { name: "pin", notice: null } },
  "needs-set-up": { "set-up-submitted": { name: "setting-up", isReplacing: false } },
  "setting-up": {
    "set-up-finished": { name: "pin", notice: null },
    "set-up-refused": { name: "needs-set-up", notice: "code-refused", isReplacing: true },
  },
  pin: { "pin-submitted": { name: "checking-pin" } },
  "checking-pin": {
    "signed-in": { name: "shift", session: renewed },
    "pin-refused": { name: "pin", notice: "wrong-pin" },
    "pin-locked": { name: "locked", until: 2 },
    "machine-removed": { name: "needs-set-up", notice: "removed", isReplacing: false },
  },
  locked: {
    "lock-ended": { name: "pin", notice: null },
    "set-up-requested": { name: "needs-set-up", notice: null, isReplacing: true },
  },
  shift: {
    "signed-in": { name: "shift", session: renewed },
    "sign-out-requested": { name: "signing-out", reason: "handed-over" },
    "session-ended": { name: "pin", notice: "session-ended" },
  },
  "signing-out": { "session-ended": { name: "pin", notice: "idle" } },
};

const pairs = Object.values(states).flatMap((state) =>
  Object.values(events).map((event) => ({ state, event, expected: legal[state.name][event.type] ?? null })),
);

describe("nextTabletState", () => {
  it.each(pairs)("$state.name + $event.type", ({ state, event, expected }) => {
    expect(nextTabletState(state, event)).toEqual(expected);
  });

  it("starts on the set-up screen when no credential is kept", () => {
    const next = nextTabletState(states.starting, { type: "started", isSetUp: false, session: null });
    expect(next).toEqual({ name: "needs-set-up", notice: null, isReplacing: false });
  });

  it("goes on with the shift after a reload", () => {
    const next = nextTabletState(states.starting, { type: "started", isSetUp: true, session });
    expect(next).toEqual({ name: "shift", session });
  });

  it("goes back to the PIN screen only while the old credential still works", () => {
    const replacing: TabletState = { name: "needs-set-up", notice: null, isReplacing: true };
    expect(nextTabletState(replacing, events["set-up-cancelled"])).toEqual({ name: "pin", notice: null });
  });

  it("has no way back once a code of another kind replaced the credential", () => {
    const next = nextTabletState(states["setting-up"], { type: "set-up-refused", notice: "wrong-kind" });
    expect(next).toEqual({ name: "needs-set-up", notice: "wrong-kind", isReplacing: false });
  });
});
