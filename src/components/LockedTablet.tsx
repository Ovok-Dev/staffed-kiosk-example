import { useEffect } from "react";

import { lockMessage } from "../lib/tablet-messages";
import { useNow } from "../lib/useNow";

const TICK_MS = 1_000;

type Props = {
  until: number;
  onLockEnded: () => void;
  onNewCode: () => void;
};

/** Ovok refuses every PIN until the lock ends. A new set-up code ends it sooner. */
export default function LockedTablet({ until, onLockEnded, onNewCode }: Props) {
  const now = useNow(TICK_MS);

  useEffect(() => {
    if (now >= until) onLockEnded();
  }, [now, until, onLockEnded]);

  return (
    <section className="panel narrow" aria-labelledby="locked-title">
      <h1 id="locked-title">Tablet locked</h1>
      <p role="alert">{lockMessage(until, now)}</p>
      <button type="button" className="button outline" onClick={onNewCode}>
        Enter a new set-up code
      </button>
    </section>
  );
}
