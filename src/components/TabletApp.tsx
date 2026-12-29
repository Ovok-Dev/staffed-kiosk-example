import { type ReactNode, useEffect, useSyncExternalStore } from "react";

import { ovok } from "../lib/ovok";
import { createTablet } from "../lib/tablet";
import type { SignInNotice } from "../lib/tablet-state";
import CaregiverSignIn from "./CaregiverSignIn";
import LockedTablet from "./LockedTablet";
import SetUpTablet from "./SetUpTablet";
import ShiftScreen from "./ShiftScreen";
import StationBar from "./StationBar";

const tablet = createTablet(ovok);

const signInWithPin = (pin: string) => void tablet.signInWithPin(pin);
const signInWithBadge = (badge: string) => void tablet.signInWithBadge(badge);
const setUp = (setupCode: string) => void tablet.setUp(setupCode);

/** A tablet that stays with one patient while the caregivers change. */
export default function TabletApp() {
  const state = useSyncExternalStore(tablet.subscribe, tablet.state);

  useEffect(() => void tablet.start(), []);

  switch (state.name) {
    case "starting":
      return <div className="restoring" aria-busy="true" />;
    case "needs-set-up":
    case "setting-up":
      return (
        <SignedOut>
          <SetUpTablet
            notice={state.name === "needs-set-up" ? state.notice : null}
            isBusy={state.name === "setting-up"}
            onSubmit={setUp}
            {...(state.isReplacing ? { onCancel: tablet.cancelSetUp } : {})}
          />
        </SignedOut>
      );
    case "signed-out":
      return <SignInScreen notice={state.notice} isBusy={false} />;
    case "checking-pin":
      return <SignInScreen notice={null} isBusy />;
    case "locked":
      return <LockedScreen until={state.until} notice={state.notice} isBusy={false} />;
    case "checking-badge":
      return state.lockedUntil === null ? (
        <SignInScreen notice={null} isBusy />
      ) : (
        <LockedScreen until={state.lockedUntil} notice={null} isBusy />
      );
    case "shift":
      return <ShiftScreen session={state.session} onSignOut={tablet.signOut} />;
    case "signing-out":
      return (
        <SignedOut>
          <p role="status">Signing out…</p>
        </SignedOut>
      );
  }
}

type SignInProgress = { notice: SignInNotice | null; isBusy: boolean };

function SignInScreen({ notice, isBusy }: SignInProgress) {
  return (
    <SignedOut>
      <CaregiverSignIn notice={notice} isBusy={isBusy} onPin={signInWithPin} onBadge={signInWithBadge} />
    </SignedOut>
  );
}

function LockedScreen({ until, notice, isBusy }: SignInProgress & { until: number }) {
  return (
    <SignedOut>
      <LockedTablet
        until={until}
        notice={notice}
        isBusy={isBusy}
        onBadge={signInWithBadge}
        onLockEnded={tablet.endLock}
        onNewCode={tablet.askForNewCode}
      />
    </SignedOut>
  );
}

function SignedOut({ children }: { children: ReactNode }) {
  return (
    <div className="station">
      <StationBar />
      <main className="stage">{children}</main>
    </div>
  );
}
