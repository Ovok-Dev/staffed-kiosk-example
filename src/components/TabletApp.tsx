import { type ReactNode, useEffect, useSyncExternalStore } from "react";

import { ovok } from "../lib/ovok";
import { createTablet } from "../lib/tablet";
import LockedTablet from "./LockedTablet";
import PinSignIn from "./PinSignIn";
import SetUpTablet from "./SetUpTablet";
import ShiftScreen from "./ShiftScreen";
import StationBar from "./StationBar";

const tablet = createTablet(ovok);

const signIn = (pin: string) => void tablet.signIn(pin);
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
    case "pin":
    case "checking-pin":
      return (
        <SignedOut>
          <PinSignIn
            notice={state.name === "pin" ? state.notice : null}
            isBusy={state.name === "checking-pin"}
            onSubmit={signIn}
          />
        </SignedOut>
      );
    case "locked":
      return (
        <SignedOut>
          <LockedTablet until={state.until} onLockEnded={tablet.endLock} onNewCode={tablet.askForNewCode} />
        </SignedOut>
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

function SignedOut({ children }: { children: ReactNode }) {
  return (
    <div className="station">
      <StationBar />
      <main className="stage">{children}</main>
    </div>
  );
}
