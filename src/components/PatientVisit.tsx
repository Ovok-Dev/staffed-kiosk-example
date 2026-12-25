import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ShieldCheck } from "lucide-react";

import type { BloodPressureEntry } from "../lib/blood-pressure";
import type { Patient } from "../lib/patients";
import { recentBloodPressure } from "../lib/readings";
import BirthDate from "./BirthDate";
import ReadingForm from "./ReadingForm";
import RecentReadings, { type Recent } from "./RecentReadings";

type Props = {
  patient: Patient;
  onSaved: (entry: BloodPressureEntry) => void;
  onDone: () => void;
};

/** Identity check, then one blood-pressure reading saved to Ovok for this patient. */
export default function PatientVisit({ patient, onSaved, onDone }: Props) {
  const [confirmed, setConfirmed] = useState(false);
  const [recent, setRecent] = useState<Recent>({ state: "loading" });

  const loadRecent = useCallback(async () => {
    try {
      setRecent({ state: "ready", readings: await recentBloodPressure(patient.ovokPatientId) });
    } catch {
      setRecent({ state: "failed" });
    }
  }, [patient.ovokPatientId]);

  useEffect(() => {
    if (confirmed) void loadRecent();
  }, [confirmed, loadRecent]);

  function saved(entry: BloodPressureEntry) {
    onSaved(entry);
    void loadRecent();
  }

  return (
    <section className="panel visit" aria-labelledby="patient-name">
      <button type="button" className="back-link" onClick={onDone}>
        <ArrowLeft size={16} aria-hidden="true" />
        Scan another card
      </button>
      <header className="identity">
        <h1 id="patient-name">
          {patient.givenName} {patient.familyName}
        </h1>
        <dl className="identifiers">
          <div>
            <dt>Date of birth</dt>
            <dd>
              <BirthDate birthDate={patient.birthDate} />
            </dd>
          </div>
          <div>
            <dt>Card</dt>
            <dd className="code">{patient.cardCode}</dd>
          </div>
        </dl>
      </header>

      {!confirmed ? (
        <div className="identity-check">
          <p>Ask the patient for their name and date of birth before you measure.</p>
          <div className="actions">
            <button type="button" className="button primary" onClick={() => setConfirmed(true)} autoFocus>
              <ShieldCheck size={20} aria-hidden="true" />
              Name and date of birth match
            </button>
            <button type="button" className="button outline" onClick={onDone}>
              Not this patient
            </button>
          </div>
        </div>
      ) : (
        <div className="record">
          <ReadingForm
            ovokPatientId={patient.ovokPatientId}
            savedMessage={`Saved to Ovok for ${patient.givenName}.`}
            autoFocus
            onSaved={saved}
            onNextPatient={onDone}
          />

          <RecentReadings recent={recent} />
        </div>
      )}
    </section>
  );
}
