import { useEffect } from "react";

import { lockMessage, SIGN_IN_MESSAGES } from "../lib/tablet-messages";
import type { SignInNotice } from "../lib/tablet-state";
import { useNow } from "../lib/useNow";
import BadgeScan from "./BadgeScan";

const TICK_MS = 1_000;

type Props = {
  until: number;
  /** Why the last badge was refused, or null. */
  notice: SignInNotice | null;
  isBusy: boolean;
  onBadge: (badge: string) => void;
  onLockEnded: () => void;
  onNewCode: () => void;
};

/** Ovok refuses every PIN until the lock ends, but still takes a badge. A new set-up code ends it sooner. */
export default function LockedTablet({ until, notice, isBusy, onBadge, onLockEnded, onNewCode }: Props) {
  const now = useNow(TICK_MS);

  useEffect(() => {
    if (now >= until) onLockEnded();
  }, [now, until, onLockEnded]);

  return (
    <section className="panel narrow" aria-labelledby="locked-title">
      <h1 id="locked-title">PINs are locked</h1>
      <p role="alert">{lockMessage(until, now)}</p>
      <BadgeScan isBusy={isBusy} onBadge={onBadge}>
        {notice && <p className="form-error" role="alert">{SIGN_IN_MESSAGES[notice]}</p>}
        {isBusy && <p role="status">Checking…</p>}
        <button type="button" className="button outline" disabled={isBusy} onClick={onNewCode}>
          Enter a new set-up code
        </button>
      </BadgeScan>
    </section>
  );
}
