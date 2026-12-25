import { useState } from "react";

import { SET_UP_MESSAGES } from "../lib/tablet-messages";
import type { SetUpNotice } from "../lib/tablet-state";

type Props = {
  notice: SetUpNotice | null;
  isBusy: boolean;
  onSubmit: (setupCode: string) => void;
  /** Left out when the tablet has no working credential to go back to. */
  onCancel?: () => void;
};

/** Entered once per tablet; the SDK keeps the credential it is exchanged for. */
export default function SetUpTablet({ notice, isBusy, onSubmit, onCancel }: Props) {
  const [setupCode, setSetupCode] = useState("");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isBusy) onSubmit(setupCode.trim());
  }

  return (
    <section className="panel narrow" aria-labelledby="set-up-title">
      <h1 id="set-up-title">Set up this tablet</h1>
      <form className="form" onSubmit={submit} autoComplete="off">
        <label className="field">
          <span>Set-up code</span>
          <input
            className="code"
            value={setupCode}
            onChange={(event) => setSetupCode(event.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            required
            autoFocus
          />
        </label>
        {notice && <p className="form-error" role="alert">{SET_UP_MESSAGES[notice]}</p>}
        <div className="actions">
          <button className="button primary" disabled={isBusy}>
            {isBusy ? "Setting up…" : "Set up"}
          </button>
          {onCancel && (
            <button type="button" className="button outline" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
