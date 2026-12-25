import { useState } from "react";
import { Check, CloudOff } from "lucide-react";

import type { BloodPressureEntry } from "../lib/blood-pressure";
import { messageFor } from "../lib/messages";
import { saveBloodPressure } from "../lib/readings";

type Props = {
  ovokPatientId: string;
  savedMessage: string;
  autoFocus?: boolean;
  onSaved?: (entry: BloodPressureEntry) => void;
  /** Left out on a tablet that stays with one patient. */
  onNextPatient?: () => void;
};

type Save = { state: "idle" | "saving" | "saved" | "queued" } | { state: "failed"; message: string };

type Fields = { systolic: string; diastolic: string; pulse: string };

const EMPTY_FIELDS: Fields = { systolic: "", diastolic: "", pulse: "" };

/** One blood pressure at a time, saved to Ovok for this patient. */
export default function ReadingForm({ ovokPatientId, savedMessage, autoFocus = false, onSaved, onNextPatient }: Props) {
  const [fields, setFields] = useState<Fields>(EMPTY_FIELDS);
  const [readingId, setReadingId] = useState(() => crypto.randomUUID());
  const [save, setSave] = useState<Save>({ state: "idle" });

  const update = (field: keyof Fields) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setFields((current) => ({ ...current, [field]: event.target.value }));

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const entry: BloodPressureEntry = {
      systolic: Number(fields.systolic),
      diastolic: Number(fields.diastolic),
      pulse: fields.pulse === "" ? null : Number(fields.pulse),
    };

    setSave({ state: "saving" });
    try {
      setSave({ state: await saveBloodPressure(ovokPatientId, readingId, entry) });
      onSaved?.(entry);
    } catch (failure) {
      setSave({ state: "failed", message: messageFor(failure) });
    }
  }

  function anotherReading() {
    setFields(EMPTY_FIELDS);
    setReadingId(crypto.randomUUID());
    setSave({ state: "idle" });
  }

  const finished = save.state === "saved" || save.state === "queued";

  return (
    <form className="reading-form" onSubmit={submit}>
      <fieldset disabled={save.state === "saving" || finished}>
        <legend>Blood pressure</legend>
        <NumberField label="Systolic" unit="mmHg" value={fields.systolic} onChange={update("systolic")} min={40} max={300} required autoFocus={autoFocus} />
        <span className="slash" aria-hidden="true">/</span>
        <NumberField label="Diastolic" unit="mmHg" value={fields.diastolic} onChange={update("diastolic")} min={20} max={200} required />
        <NumberField label="Pulse" unit="bpm" value={fields.pulse} onChange={update("pulse")} min={20} max={250} hint="Optional" />
      </fieldset>

      {save.state === "failed" && <p className="form-error" role="alert">{save.message}</p>}

      {finished ? (
        <div className="saved" role="status">
          <span className={`saved-mark is-${save.state}`} aria-hidden="true">
            {save.state === "saved" ? <Check size={20} strokeWidth={2.5} /> : <CloudOff size={20} />}
          </span>
          <p>
            {save.state === "saved"
              ? savedMessage
              : "Kept on this tablet. It saves to Ovok when the connection is back."}
          </p>
          <div className="actions">
            {onNextPatient && (
              <button type="button" className="button primary" onClick={onNextPatient} autoFocus>
                Next patient
              </button>
            )}
            <button
              type="button"
              className={`button ${onNextPatient ? "outline" : "primary"}`}
              onClick={anotherReading}
              autoFocus={!onNextPatient}
            >
              Add another reading
            </button>
          </div>
        </div>
      ) : (
        <button className="button primary save" disabled={save.state === "saving"}>
          {save.state === "saving" ? "Saving…" : "Save reading"}
        </button>
      )}
    </form>
  );
}

type NumberFieldProps = {
  label: string;
  unit: string;
  value: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  min: number;
  max: number;
  required?: boolean;
  autoFocus?: boolean;
  hint?: string;
};

function NumberField({ label, unit, hint, ...input }: NumberFieldProps) {
  return (
    <label className="number-field">
      <span className="number-label">
        <span>
          {label}
          {hint && <span className="hint"> · {hint}</span>}
        </span>
        <span className="unit">{unit}</span>
      </span>
      <span className="number-box">
        <input type="number" inputMode="numeric" step={1} {...input} />
      </span>
    </label>
  );
}
