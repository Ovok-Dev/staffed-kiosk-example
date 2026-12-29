import { SIGN_IN_MESSAGES } from "../lib/tablet-messages";
import type { SignInNotice } from "../lib/tablet-state";
import BadgeScan from "./BadgeScan";
import PinForm from "./PinForm";

const SIGN_OUT_NOTICES = new Set<SignInNotice>(["handed-over", "idle", "session-ended"]);

type Props = {
  notice: SignInNotice | null;
  isBusy: boolean;
  onPin: (pin: string) => void;
  onBadge: (badge: string) => void;
};

/** Shown between caregivers, so it never names the patient. */
export default function CaregiverSignIn({ notice, isBusy, onPin, onBadge }: Props) {
  const isSignOut = notice !== null && SIGN_OUT_NOTICES.has(notice);

  return (
    <section className="panel narrow" aria-labelledby="sign-in-title">
      <h1 id="sign-in-title">Sign in</h1>
      {isSignOut && <p className="notice" role="status">{SIGN_IN_MESSAGES[notice]}</p>}
      <BadgeScan isBusy={isBusy} onBadge={onBadge}>
        <PinForm
          submitLabel="Sign in"
          isBusy={isBusy}
          error={notice && !isSignOut ? SIGN_IN_MESSAGES[notice] : null}
          onSubmit={onPin}
        />
      </BadgeScan>
    </section>
  );
}
