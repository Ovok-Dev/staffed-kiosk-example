import { OvokError } from "@ovok/core";

import type { CameraProblem } from "./badge-camera";
import { momentText } from "./moment";
import { lockedUntil, signInRefusal } from "./tablet-refusals";
import type { SetUpNotice, SignInNotice } from "./tablet-state";

const OFFLINE = "The tablet is offline. Ovok can check a badge or a PIN only with a connection.";
const TRY_LATER = "Ovok could not answer. Try again in a minute.";

export const SET_UP_MESSAGES: Record<SetUpNotice, string> = {
  "code-refused": "This code is wrong, already used or older than one hour. Ask the back office for a new one.",
  "wrong-kind": "This code is not for a caregiver tablet. Ask the back office for another one.",
  removed: "This tablet was removed or set up again. Enter a new set-up code.",
  offline: "The tablet is offline. Set-up needs a connection.",
  "try-later": TRY_LATER,
};

export const SIGN_IN_MESSAGES: Record<SignInNotice, string> = {
  "wrong-pin": "Wrong PIN. After five refused tries the tablet stops taking PINs for a while.",
  "badge-refused": "This badge is unknown or was withdrawn. Ask the back office for a new one.",
  "not-assigned": "You have no assignment for this tablet right now. Ask the back office.",
  "patient-unavailable": "This patient's record is closed. Ask the back office to link the tablet to a patient.",
  "account-unsuitable": "Your account is not ready for this tablet. Ask the back office.",
  offline: OFFLINE,
  "try-later": TRY_LATER,
  "handed-over": "Signed out. The next caregiver can sign in.",
  idle: "Signed out after 90 seconds without input.",
  "session-ended": "Your session ended. A reading that was not sent yet stays on this tablet.",
};

export const CAMERA_MESSAGES: Record<CameraProblem, string> = {
  refused: "The browser blocks the camera for this page. Allow it in the browser's settings to scan a badge.",
  unavailable: "The tablet's camera cannot be used right now.",
};

const EXTENSION_MESSAGES: Record<string, string> = {
  CAREGIVER_BADGE_INVALID: "This is not your badge, or it was withdrawn.",
  ASSIGNMENT_NOT_ACTIVE: "This assignment has ended. Only the back office can open it again.",
  ASSIGNMENT_NOT_FOUND: "This assignment is gone. Ask the back office.",
  ASSIGNMENT_EXTENSION_TOO_LONG: "This is later than allowed. Choose an earlier end.",
};

export function lockMessage(until: number, now: number): string {
  return `Too many refused tries. The tablet takes PINs again at ${momentText(until, now)}. A badge still works.`;
}

/** Why an extension failed. The caregiver stays signed in. */
export function extensionMessage(error: unknown, now: number): string {
  const until = lockedUntil(error, now);
  if (until !== null) return lockMessage(until, now);
  const code = error instanceof OvokError ? error.code : null;
  return EXTENSION_MESSAGES[code ?? ""] ?? SIGN_IN_MESSAGES[signInRefusal(error)];
}
