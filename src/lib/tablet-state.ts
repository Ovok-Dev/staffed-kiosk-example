import type { CaregiverSession } from "@ovok/core";

export type SetUpNotice = "code-refused" | "wrong-kind" | "removed" | "offline" | "try-later";

export type SignInRefusal =
  | "wrong-pin"
  | "badge-refused"
  | "not-assigned"
  | "patient-unavailable"
  | "account-unsuitable"
  | "offline"
  | "try-later";

export type SignOutReason = "handed-over" | "idle";

export type SignInNotice = SignInRefusal | SignOutReason | "session-ended";

/** `isReplacing`: the tablet still has a working credential, so the caregiver may go back to the sign-in screen. */
type SetUp = { isReplacing: boolean };

export type TabletState =
  | { name: "starting" }
  | ({ name: "needs-set-up"; notice: SetUpNotice | null } & SetUp)
  | ({ name: "setting-up" } & SetUp)
  | { name: "signed-out"; notice: SignInNotice | null }
  | { name: "checking-pin" }
  /** `lockedUntil`: PINs are locked until then, which a refused badge does not change; null while they are not. */
  | { name: "checking-badge"; lockedUntil: number | null }
  /** PINs are refused; a badge still signs in. */
  | { name: "locked"; until: number; notice: SignInNotice | null }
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
  | { type: "badge-submitted" }
  | { type: "sign-in-refused"; notice: SignInRefusal }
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
      return session ? { name: "shift", session } : { name: "signed-out", notice: null };
    },
  },
  "needs-set-up": {
    "set-up-submitted": ({ isReplacing }) => ({ name: "setting-up", isReplacing }),
    "set-up-cancelled": ({ isReplacing }) => (isReplacing ? { name: "signed-out", notice: null } : null),
  },
  "setting-up": {
    "set-up-finished": () => ({ name: "signed-out", notice: null }),
    "set-up-refused": ({ isReplacing }, { notice }) => ({
      name: "needs-set-up",
      notice,
      isReplacing: isReplacing && notice !== "wrong-kind",
    }),
  },
  "signed-out": {
    "pin-submitted": () => ({ name: "checking-pin" }),
    "badge-submitted": () => ({ name: "checking-badge", lockedUntil: null }),
  },
  "checking-pin": {
    "signed-in": (_, { session }) => ({ name: "shift", session }),
    "sign-in-refused": (_, { notice }) => ({ name: "signed-out", notice }),
    "pin-locked": (_, { until }) => ({ name: "locked", until, notice: null }),
    "machine-removed": () => ({ name: "needs-set-up", notice: "removed", isReplacing: false }),
  },
  "checking-badge": {
    "signed-in": (_, { session }) => ({ name: "shift", session }),
    "sign-in-refused": ({ lockedUntil }, { notice }) =>
      lockedUntil === null ? { name: "signed-out", notice } : { name: "locked", until: lockedUntil, notice },
    "pin-locked": (_, { until }) => ({ name: "locked", until, notice: null }),
    "machine-removed": () => ({ name: "needs-set-up", notice: "removed", isReplacing: false }),
  },
  locked: {
    "badge-submitted": ({ until }) => ({ name: "checking-badge", lockedUntil: until }),
    "lock-ended": ({ notice }) => ({ name: "signed-out", notice }),
    "set-up-requested": () => ({ name: "needs-set-up", notice: null, isReplacing: true }),
  },
  shift: {
    "signed-in": (_, { session }) => ({ name: "shift", session }),
    "sign-out-requested": (_, { reason }) => ({ name: "signing-out", reason }),
    "session-ended": () => ({ name: "signed-out", notice: "session-ended" }),
  },
  "signing-out": {
    "session-ended": ({ reason }) => ({ name: "signed-out", notice: reason }),
  },
};

/** The state after an event, or null when the event means nothing in this state. */
export function nextTabletState(state: TabletState, event: TabletEvent): TabletState | null {
  const transition = TRANSITIONS[state.name][event.type] as
    | ((state: TabletState, event: TabletEvent) => TabletState | null)
    | undefined;
  return transition?.(state, event) ?? null;
}
