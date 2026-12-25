import { IndexedDbOutboxStore, Ovok, type OvokConfig } from "@ovok/core";

import { config } from "./config";

/** Renew a token this close to its expiry before handing it to the register. */
const TOKEN_MARGIN_MS = 60_000;

/** The tablet's credential and its unsent readings outlive the tab; the caregiver's session does not. */
const caregiverTabletOptions = {
  machineCredentialStorage: window.localStorage,
  outboxStore: new IndexedDbOutboxStore({ name: "caregiver-tablet" }),
} satisfies Partial<OvokConfig>;

/** The session lasts until the tab closes, so a reload mid-shift keeps the nurse or caregiver signed in. */
export const ovok = new Ovok({
  baseUrl: config.ovokBaseUrl,
  tenantCode: config.tenantCode,
  fhirPath: "/fhir/R4/",
  authVersion: "v2",
  storage: window.sessionStorage,
  timeoutMs: 15_000,
  ...(config.mode === "caregiver-tablet" ? caregiverTabletOptions : {}),
});

export class SignedOutError extends Error {
  constructor() {
    super("Sign in to Ovok to continue.");
  }
}

/** A current access token for calls Ovok's client does not make itself. */
export async function accessToken(): Promise<string> {
  const session = await ovok.session.current();
  if (!session) throw new SignedOutError();
  if (session.expiresAt - Date.now() > TOKEN_MARGIN_MS) return session.accessToken;

  await ovok.auth.me();
  const renewed = await ovok.session.current();
  if (!renewed) throw new SignedOutError();
  return renewed.accessToken;
}
