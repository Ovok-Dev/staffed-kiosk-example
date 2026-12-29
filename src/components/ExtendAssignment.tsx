import { useState } from "react";

import { extensionEnds } from "../lib/assignments";
import { momentText } from "../lib/moment";
import { ovok } from "../lib/ovok";
import { extensionMessage } from "../lib/tablet-messages";
import BadgeScan from "./BadgeScan";
import PinForm from "./PinForm";

/** What confirms that the caregiver who is signed in asks for the time. */
type Confirmation = { pin: string } | { badge: string };

type Props = {
  assignmentId: string;
  currentEnd: string;
  latestEnd: string;
  onClose: () => void;
};

/** More time on the caregiver's own assignment. The new end reaches the shift screen through the session. */
export default function ExtendAssignment({ assignmentId, currentEnd, latestEnd, onClose }: Props) {
  const [endsAt, setEndsAt] = useState(latestEnd);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function extend(confirmation: Confirmation) {
    setIsBusy(true);
    setError(null);
    try {
      await ovok.assignments.extend(assignmentId, { ...confirmation, endsAt });
      onClose();
    } catch (failure) {
      setError(extensionMessage(failure, Date.now()));
      setIsBusy(false);
    }
  }

  return (
    <section className="extension" aria-labelledby="extension-title">
      <h2 id="extension-title">Extend the assignment</h2>
      <label className="field">
        <span>New end</span>
        <select value={endsAt} onChange={(event) => setEndsAt(event.target.value)}>
          {extensionEnds(currentEnd, latestEnd).map((end) => (
            <option key={end} value={end}>
              {momentText(Date.parse(end), Date.now())}
            </option>
          ))}
        </select>
      </label>
      <BadgeScan isBusy={isBusy} onBadge={(badge) => void extend({ badge })}>
        <PinForm
          submitLabel="Extend"
          isBusy={isBusy}
          error={error}
          onSubmit={(pin) => void extend({ pin })}
          onCancel={onClose}
        />
      </BadgeScan>
    </section>
  );
}
