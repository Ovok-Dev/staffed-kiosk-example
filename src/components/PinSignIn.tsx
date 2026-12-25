import { PIN_MESSAGES } from "../lib/tablet-messages";
import type { PinNotice } from "../lib/tablet-state";
import PinForm from "./PinForm";

const SIGN_OUT_NOTICES = new Set<PinNotice>(["handed-over", "idle", "session-ended"]);

type Props = {
  notice: PinNotice | null;
  isBusy: boolean;
  onSubmit: (pin: string) => void;
};

/** Shown between caregivers, so it never names the patient. */
export default function PinSignIn({ notice, isBusy, onSubmit }: Props) {
  const isSignOut = notice !== null && SIGN_OUT_NOTICES.has(notice);

  return (
    <section className="panel narrow" aria-labelledby="pin-title">
      <h1 id="pin-title">Sign in</h1>
      {isSignOut && <p className="notice" role="status">{PIN_MESSAGES[notice]}</p>}
      <PinForm
        submitLabel="Sign in"
        isBusy={isBusy}
        error={notice && !isSignOut ? PIN_MESSAGES[notice] : null}
        onSubmit={onSubmit}
      />
    </section>
  );
}
