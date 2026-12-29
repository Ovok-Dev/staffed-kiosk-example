import type { CaregiverSession, MachineIdentity, RequestOptions, Session, SessionChangeListener } from "@ovok/core";

import { signInFailure, setUpRefusal } from "./tablet-refusals";
import { nextTabletState, type SignOutReason, type TabletEvent, type TabletState } from "./tablet-state";

/** Signing out ends the session on the tablet even when Ovok cannot be told, so it does not wait long. */
const SIGN_OUT_TIMEOUT_MS = 5_000;

/** The part of the `Ovok` client the tablet uses. */
export type TabletClient = {
  auth: {
    machine: {
      identity(): Promise<MachineIdentity | null>;
      enroll(enrollment: { setupCode: string }): Promise<{ machine: MachineIdentity }>;
      forget(): Promise<void>;
      loginWithPin(login: { pin: string }): Promise<CaregiverSession>;
      loginWithBadge(login: { badge: string }): Promise<CaregiverSession>;
    };
    logout(options?: RequestOptions): Promise<unknown>;
  };
  session: {
    current(): Promise<Session | null>;
    onChange(listener: SessionChangeListener): () => void;
  };
};

export type Tablet = {
  state(): TabletState;
  subscribe(listener: () => void): () => void;
  start(): Promise<void>;
  setUp(setupCode: string): Promise<void>;
  askForNewCode(): void;
  cancelSetUp(): void;
  signInWithPin(pin: string): Promise<void>;
  signInWithBadge(badge: string): Promise<void>;
  endLock(): void;
  signOut(reason: SignOutReason): Promise<void>;
};

function isCaregiverSession(session: Session | null): session is CaregiverSession {
  return session?.machine !== undefined && session.assignments !== undefined && session.patientId !== undefined;
}

/** Turns what happens on the tablet into state changes. It never keeps or logs a PIN, a badge or a set-up code. */
export function createTablet(ovok: TabletClient, log: (line: string) => void = console.info): Tablet {
  let state: TabletState = { name: "starting" };
  const listeners = new Set<() => void>();

  function dispatch(event: TabletEvent): boolean {
    const from = state.name;
    const next = nextTabletState(state, event);
    const outcome = next ? "changed" : "ignored";
    log(JSON.stringify({ event: "tablet_transition", trigger: event.type, from, to: next?.name ?? from, outcome }));
    if (!next) return false;
    state = next;
    listeners.forEach((listener) => listener());
    return true;
  }

  ovok.session.onChange((session) => {
    if (isCaregiverSession(session)) dispatch({ type: "signed-in", session });
    else dispatch({ type: "session-ended" });
  });

  return {
    state: () => state,

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    async start() {
      const [machine, session] = await Promise.all([ovok.auth.machine.identity(), ovok.session.current()]);
      dispatch({ type: "started", isSetUp: machine !== null, session: isCaregiverSession(session) ? session : null });
    },

    async setUp(setupCode) {
      if (!dispatch({ type: "set-up-submitted" })) return;
      try {
        const { machine } = await ovok.auth.machine.enroll({ setupCode });
        if (machine.kind === "caregiver") {
          dispatch({ type: "set-up-finished" });
          return;
        }
        await ovok.auth.machine.forget();
        dispatch({ type: "set-up-refused", notice: "wrong-kind" });
      } catch (failure) {
        dispatch({ type: "set-up-refused", notice: setUpRefusal(failure) });
      }
    },

    askForNewCode: () => void dispatch({ type: "set-up-requested" }),
    cancelSetUp: () => void dispatch({ type: "set-up-cancelled" }),

    async signInWithPin(pin) {
      if (!dispatch({ type: "pin-submitted" })) return;
      try {
        await ovok.auth.machine.loginWithPin({ pin });
      } catch (failure) {
        dispatch(signInFailure(failure, Date.now()));
      }
    },

    async signInWithBadge(badge) {
      if (!dispatch({ type: "badge-submitted" })) return;
      try {
        await ovok.auth.machine.loginWithBadge({ badge });
      } catch (failure) {
        dispatch(signInFailure(failure, Date.now()));
      }
    },

    endLock: () => void dispatch({ type: "lock-ended" }),

    async signOut(reason) {
      if (!dispatch({ type: "sign-out-requested", reason })) return;
      try {
        await ovok.auth.logout({ timeoutMs: SIGN_OUT_TIMEOUT_MS });
      } catch {
        log(JSON.stringify({ event: "tablet_sign_out_not_sent", reason, outcome: "failure" }));
      }
    },
  };
}
