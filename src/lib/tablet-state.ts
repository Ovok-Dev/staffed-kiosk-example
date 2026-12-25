import type { CaregiverSession } from "@ovok/core";

export type SetUpNotice = "code-refused" | "wrong-kind" | "removed" | "offline" | "try-later";

export type PinRefusal =
  | "wrong-pin"
  | "not-assigned"
  | "patient-unavailable"
  | "account-unsuitable"
  | "offline"
  | "try-later";

export type SignOutReason = "handed-over" | "idle";

export type PinNotice = PinRefusal | SignOutReason | "session-ended";

/** `isReplacing`: the tablet still has a working credential, so the caregiver may go back to the PIN screen. */
type SetUp = { isReplacing: boolean };

export type TabletState =
  | { name: "starting" }
  | ({ name: "needs-set-up"; notice: SetUpNotice | null } & SetUp)
  | ({ name: "setting-up" } & SetUp)
  | { name: "pin"; notice: PinNotice | null }
  | { name: "checking-pin" }
  | { name: "locked"; until: number }
  | { name: "shift"; session: CaregiverSession }
  | { name: "signing-out"; reason: SignOutReason };

export type TabletEvent =
  | { type: "started"; isSetUp: boolean; session: CaregiverSession | null }
  | { type: "set-up-requested" }
  | { type: "set-up-cancelled" }
  | { type: "set-up-submitted" }
  | { type: "set-up-refused"; notice: SetUpNotice }
  | { type: "set-up-finished" }
  | { type: "pin-submitted" }
  | { type: "pin-refused"; notice: PinRefusal }
  | { type: "pin-locked"; until: number }
  | { type: "lock-ended" }
  | { type: "machine-removed" }
  | { type: "signed-in"; session: CaregiverSession }
  | { type: "sign-out-requested"; reason: SignOutReason }
  | { type: "session-ended" };

type StateNamed<Name> = Extract<TabletState, { name: Name }>;
type EventTyped<Type> = Extract<TabletEvent, { type: Type }>;

type Transitions = {
  [Name in TabletState["name"]]: {
    [Type in TabletEvent["type"]]?: (state: StateNamed<Name>, event: EventTyped<Type>) => TabletState | null;
  };
};

const TRANSITIONS: Transitions = {
  starting: {
    started: (_, { isSetUp, session }) => {
      if (!isSetUp) return { name: "needs-set-up", notice: null, isReplacing: false };
      return session ? { name: "shift", session } : { name: "pin", notice: null };
    },
  },
  "needs-set-up": {
    "set-up-submitted": ({ isReplacing }) => ({ name: "setting-up", isReplacing }),
    "set-up-cancelled": ({ isReplacing }) => (isReplacing ? { name: "pin", notice: null } : null),
  },
  "setting-up": {
    "set-up-finished": () => ({ name: "pin", notice: null }),
    "set-up-refused": ({ isReplacing }, { notice }) => ({
      name: "needs-set-up",
      notice,
      isReplacing: isReplacing && notice !== "wrong-kind",
    }),
  },
  pin: {
    "pin-submitted": () => ({ name: "checking-pin" }),
  },
  "checking-pin": {
    "signed-in": (_, { session }) => ({ name: "shift", session }),
    "pin-refused": (_, { notice }) => ({ name: "pin", notice }),
    "pin-locked": (_, { until }) => ({ name: "locked", until }),
    "machine-removed": () => ({ name: "needs-set-up", notice: "removed", isReplacing: false }),
  },
  locked: {
    "lock-ended": () => ({ name: "pin", notice: null }),
    "set-up-requested": () => ({ name: "needs-set-up", notice: null, isReplacing: true }),
  },
  shift: {
    "signed-in": (_, { session }) => ({ name: "shift", session }),
    "sign-out-requested": (_, { reason }) => ({ name: "signing-out", reason }),
    "session-ended": () => ({ name: "pin", notice: "session-ended" }),
  },
  "signing-out": {
    "session-ended": ({ reason }) => ({ name: "pin", notice: reason }),
  },
};

/** The state after an event, or null when the event means nothing in this state. */
export function nextTabletState(state: TabletState, event: TabletEvent): TabletState | null {
  const transition = TRANSITIONS[state.name][event.type] as
    | ((state: TabletState, event: TabletEvent) => TabletState | null)
    | undefined;
  return transition?.(state, event) ?? null;
}
