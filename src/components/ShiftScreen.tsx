import { useCallback, useEffect, useRef, useState } from "react";
import type { HumanName, Patient } from "@medplum/fhirtypes";
import type { CaregiverSession, OutboxSnapshot } from "@ovok/core";

import { lastBy } from "../lib/assignments";
import { momentText } from "../lib/moment";
import { ovok } from "../lib/ovok";
import type { SignOutReason } from "../lib/tablet-state";
import { IDLE_RESET_MS, useIdleReset } from "../lib/useIdleReset";
import { useNow } from "../lib/useNow";
import { useShiftRecord } from "../lib/useShiftRecord";
import BirthDate from "./BirthDate";
import ExtendAssignment from "./ExtendAssignment";
import ReadingForm from "./ReadingForm";
import RecentReadings from "./RecentReadings";
import StationBar from "./StationBar";

const CLOCK_TICK_MS = 15_000;

type Props = {
  session: CaregiverSession;
  onSignOut: (reason: SignOutReason) => void;
};

/** One caregiver's turn at the tablet. */
export default function ShiftScreen({ session, onSignOut }: Props) {
  const signOutIdle = useCallback(() => onSignOut("idle"), [onSignOut]);
  useIdleReset(true, IDLE_RESET_MS, signOutIdle);

  return (
    <div className="station">
      <StationBar endLabel="Hand over" onEnd={() => onSignOut("handed-over")} />
      <main className="stage">
        {session.patientId === null ? (
          <section className="panel narrow">
            <h1>No patient</h1>
            <p>This tablet is not linked to a patient. Ask the back office to link one.</p>
          </section>
        ) : (
          <PatientShift session={session} patientId={session.patientId} />
        )}
      </main>
    </div>
  );
}

function PatientShift({ session, patientId }: { session: CaregiverSession; patientId: string }) {
  const caregiverId = session.profile.reference.replace("Practitioner/", "");
  const { patient, caregiver, recent, waiting, outbox } = useShiftRecord(patientId, caregiverId);
  const [isExtending, setIsExtending] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const now = useNow(CLOCK_TICK_MS);

  const endsAt = lastBy("endsAt", session.assignments)?.endsAt ?? null;
  const extendable = lastBy("latestEndsAt", session.assignments);
  const canExtend = endsAt !== null && extendable !== null && Date.parse(extendable.latestEndsAt) > Date.parse(endsAt);
  const isPastEnd = endsAt !== null && now >= Date.parse(endsAt);

  useEffect(() => heading.current?.focus(), []);

  useEffect(() => {
    // Ovok decides when access ends: any request after the end is refused, and the SDK then ends the session.
    if (isPastEnd) ovok.auth.me().catch(() => undefined);
  }, [isPastEnd, now]);

  return (
    <section className="panel visit" aria-labelledby="patient-name">
      <header className="identity">
        <h1 id="patient-name" ref={heading} tabIndex={-1}>
          {patient ? patientName(patient) : "Patient"}
        </h1>
        <dl className="identifiers">
          {patient?.birthDate && (
            <div>
              <dt>Date of birth</dt>
              <dd>
                <BirthDate birthDate={patient.birthDate} />
              </dd>
            </div>
          )}
          <div>
            <dt>Caregiver</dt>
            <dd>{humanName(caregiver?.name) ?? "Signed in"}</dd>
          </div>
          {endsAt && (
            <div>
              <dt>Assignment ends</dt>
              <dd>{momentText(Date.parse(endsAt), now)}</dd>
            </div>
          )}
        </dl>
        {canExtend && !isPastEnd && !isExtending && (
          <button type="button" className="button outline compact" onClick={() => setIsExtending(true)}>
            Extend
          </button>
        )}
      </header>

      {canExtend && isExtending && (
        <ExtendAssignment
          assignmentId={extendable.id}
          currentEnd={endsAt}
          latestEnd={extendable.latestEndsAt}
          onClose={() => setIsExtending(false)}
        />
      )}

      <div className="record">
        {isPastEnd && (
          <p className="form-error" role="alert">
            Your assignment has ended. Ovok does not accept readings taken after it.
          </p>
        )}
        <ReadingForm ovokPatientId={patientId} savedMessage="Saved to Ovok." />
        <OutboxStatus outbox={outbox} />
        <RecentReadings recent={recent} waiting={waiting} />
      </div>
    </section>
  );
}

function OutboxStatus({ outbox }: { outbox: OutboxSnapshot | null }) {
  const isWaiting = outbox !== null && outbox.pending > 0;

  return (
    <div className="outbox-status" aria-live="polite">
      {isWaiting && (
        <p>
          {readingCount(outbox.pending)} waiting to be sent. What waits stays on this tablet and goes out under your
          name, also after you hand over.
        </p>
      )}
      {/* `offline` tells how the last send went, so it says nothing while no reading waits. */}
      {isWaiting && outbox.offline && (
        <p>The tablet is offline. After a hand-over, nobody can sign in until it is back online.</p>
      )}
      {outbox && outbox.rejected > 0 && (
        <p className="form-error">{readingCount(outbox.rejected)} refused by Ovok. Tell the back office.</p>
      )}
    </div>
  );
}

const readingCount = (count: number) => (count === 1 ? "1 reading" : `${count} readings`);

function humanName(names: HumanName[] | undefined): string | null {
  const name = names?.[0];
  return name?.text ?? ([...(name?.given ?? []), name?.family].filter(Boolean).join(" ") || null);
}

/** A patient without a name in Ovok goes by their pseudonym. */
function patientName(patient: Patient): string {
  return humanName(patient.name) ?? patient.identifier?.[0]?.value ?? "Patient";
}
