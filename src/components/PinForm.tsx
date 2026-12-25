import { type ReactNode, useId, useState } from "react";
import { Delete } from "lucide-react";

const PIN_LENGTH = 6;
const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];

type Props = {
  submitLabel: string;
  isBusy: boolean;
  /** Why the last try failed, or null. */
  error: string | null;
  onSubmit: (pin: string) => void;
  onCancel?: () => void;
  children?: ReactNode;
};

/** Six digits, typed on a keyboard or tapped on the keypad. The PIN is cleared as soon as it is sent. */
export default function PinForm({ submitLabel, isBusy, error, onSubmit, onCancel, children }: Props) {
  const [pin, setPin] = useState("");
  const [isIncomplete, setIsIncomplete] = useState(false);
  const inputId = useId();
  const progressId = useId();

  function change(typed: string) {
    if (isBusy) return;
    setPin(typed.replace(/\D/g, "").slice(0, PIN_LENGTH));
    setIsIncomplete(false);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isBusy) return;
    if (pin.length < PIN_LENGTH) {
      setIsIncomplete(true);
      return;
    }
    setPin("");
    onSubmit(pin);
  }

  const problem = isIncomplete ? `Enter all ${PIN_LENGTH} digits.` : error;

  return (
    <form className="form pin-form" onSubmit={submit} autoComplete="off">
      {children}
      <div className="field">
        <label htmlFor={inputId}>PIN</label>
        {/* Not a password field: a browser would offer to save the PIN. */}
        <input
          id={inputId}
          className="pin-input"
          inputMode="none"
          autoComplete="off"
          value={pin}
          onChange={(event) => change(event.target.value)}
          aria-describedby={progressId}
          autoFocus
        />
        <span id={progressId} className="visually-hidden" aria-live="polite">
          {pin.length} of {PIN_LENGTH} digits entered
        </span>
      </div>

      {/* Keeps the focus in the field, so Enter still sends the PIN. */}
      <div className="keypad" role="group" aria-label="Keypad" onMouseDown={(event) => event.preventDefault()}>
        {DIGITS.map((digit) => (
          <button key={digit} type="button" className="button outline" onClick={() => change(pin + digit)}>
            {digit}
          </button>
        ))}
        <button type="button" className="button outline" aria-label="Delete the last digit" onClick={() => change(pin.slice(0, -1))}>
          <Delete size={24} aria-hidden="true" />
        </button>
      </div>

      {problem && <p className="form-error" role="alert">{problem}</p>}
      <div className="actions">
        <button className="button primary" disabled={isBusy}>
          {isBusy ? "Checking…" : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="button outline" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
