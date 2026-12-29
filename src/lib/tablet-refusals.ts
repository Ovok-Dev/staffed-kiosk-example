import { OvokConnectionError, OvokError, OvokPermissionError } from "@ovok/core";

import type { SetUpNotice, SignInRefusal, TabletEvent } from "./tablet-state";

/** Ovok's first lock lasts this long; used only when the answer carries no `Retry-After`. */
const DEFAULT_LOCK_MS = 15 * 60_000;

const SIGN_IN_REFUSALS: Record<string, SignInRefusal> = {
  CAREGIVER_PIN_INVALID: "wrong-pin",
  CAREGIVER_BADGE_INVALID: "badge-refused",
  CAREGIVER_NOT_ASSIGNED: "not-assigned",
  CAREGIVER_ACCESS_TOO_WIDE: "account-unsuitable",
  CAREGIVER_ACCESS_WITHOUT_PATIENTS: "account-unsuitable",
  MACHINE_PATIENT_ARCHIVED: "patient-unavailable",
  MACHINE_PATIENT_UNAVAILABLE: "patient-unavailable",
};

const REMOVED_MACHINE_CODES = new Set(["MACHINE_CREDENTIAL_INVALID", "machine_not_set_up"]);

/** When a locked tablet takes PINs again, or null when the failure is no lock. */
export function lockedUntil(error: unknown, now: number): number | null {
  if (!(error instanceof OvokError) || error.code !== "MACHINE_PIN_LOCKED") return null;
  return now + (error.retryAfterMs ?? DEFAULT_LOCK_MS);
}

export function signInRefusal(error: unknown): SignInRefusal {
  if (error instanceof OvokConnectionError) return "offline";
  if (!(error instanceof OvokError)) return "try-later";
  if (error.code === null && error instanceof OvokPermissionError) return "account-unsuitable";
  return SIGN_IN_REFUSALS[error.code ?? ""] ?? "try-later";
}

/** What a failed sign-in means for the tablet. */
export function signInFailure(error: unknown, now: number): TabletEvent {
  if (error instanceof OvokError && REMOVED_MACHINE_CODES.has(error.code ?? "")) return { type: "machine-removed" };
  const until = lockedUntil(error, now);
  return until === null ? { type: "sign-in-refused", notice: signInRefusal(error) } : { type: "pin-locked", until };
}

export function setUpRefusal(error: unknown): SetUpNotice {
  if (error instanceof OvokConnectionError) return "offline";
  return error instanceof OvokError && error.code === "MACHINE_SETUP_CODE_INVALID" ? "code-refused" : "try-later";
}
