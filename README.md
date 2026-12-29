# Ovok staffed kiosk with Supabase

[![npm: @ovok/core](https://img.shields.io/npm/v/@ovok/core?label=%40ovok%2Fcore)](https://www.npmjs.com/package/@ovok/core)
[![CI](https://github.com/Ovok-Dev/staffed-kiosk-example/actions/workflows/ci.yml/badge.svg?branch=dev)](https://github.com/Ovok-Dev/staffed-kiosk-example/actions)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![Supabase](https://img.shields.io/badge/Supabase-self--hosted-3FCF8E?logo=supabase)
![Node](https://img.shields.io/badge/Node-24%2B-339933?logo=node.js)
![Status](https://img.shields.io/badge/example-not_for_clinical_use-orange)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)

A shared measurement station for a ward or clinic. A nurse signs in once per shift, scans each patient's card, checks the patient's name and date of birth, and saves a blood-pressure reading to Ovok. Patients never sign in.

The patient register lives in your own self-hosted [Supabase](https://supabase.com). Ovok holds a Patient that carries only a pseudonym, plus the readings, so names and dates of birth never reach Ovok.

It can also run as a [caregiver tablet](#run-it-as-a-caregiver-tablet): a tablet that stays with one patient, where caregivers take turns and sign in with a QR badge or a six-digit PIN.

The step-by-step guide is [Run a staffed measurement kiosk](https://docs.ovok.com/guides/staffed-kiosk) on docs.ovok.com.

## What each part holds

| | Supabase (yours) | Ovok |
| --- | --- | --- |
| Patient | Name, date of birth, card code, pseudonym (`patients.id`) | A Patient with only `identifier` = the pseudonym |
| Readings | Nothing | Blood-pressure Observations on that Patient |
| Staff | Nothing | Practitioner accounts; each reading names the nurse who saved it |

- `supabase/migrations/`: the `patients` table, with row level security on and no grants to `anon` or `authenticated`.
- `supabase/functions/patients/`: the only way into the register. It checks the nurse's Ovok token with `GET /v2/auth/me`, serves the register, and creates each patient's Ovok Patient with a conditional create.
- `src/`: the kiosk. It signs nurses in with `@ovok/core`, looks patients up through the function, and saves readings with `ovok.measurements.save({ patientId })`.

## Run locally

Requirements: Node.js 24 or newer, npm, and Docker.

```sh
npm ci
npm run supabase -- start
```

`supabase start` runs Postgres, the API gateway and the Edge Functions runtime, applies the migration and serves the function.

Configure the function and the kiosk:

```sh
cp supabase/functions/.env.example supabase/functions/.env
cp .env.example .env.local
```

| File | Variable | Value |
| --- | --- | --- |
| `supabase/functions/.env` | `OVOK_BASE_URL` | `https://api.sandbox.ovok.com` |
| | `OVOK_PROJECT_ID` | Your sandbox project's id (`project.id` from `GET /v2/auth/me`) |
| | `PATIENT_IDENTIFIER_SYSTEM` | A URL you control that names your register |
| `.env.local` | `VITE_KIOSK_MODE` | `station`, the default |
| | `VITE_OVOK_TENANT_CODE` | Your sandbox project's tenant code |
| | `VITE_SUPABASE_URL` | `http://127.0.0.1:54321` |
| | `VITE_STATION_NAME` | The name shown in the kiosk header |

Restart Supabase after changing the function's `.env`, then start the kiosk:

```sh
npm run supabase -- stop && npm run supabase -- start
npm run dev
```

Open http://localhost:5173 and sign in with a practitioner account of the project. When the same email and password also open other projects of the tenant, the kiosk picks the one in `VITE_OVOK_TENANT_CODE`.

## Prepare the Ovok project

1. Create a sandbox project and keep practitioner login on. Patient login and registration can stay off.
2. Give kiosk staff an access policy that allows Patient read and create, and Observation read and create.
3. Confirm the `transaction-bundles` feature is on; each reading is saved as one transaction.

Details: [Configure the Ovok project](https://docs.ovok.com/guides/staffed-kiosk/configure-the-ovok-project).

## Run it as a caregiver tablet

Choose this mode when the tablet stays with one patient and the caregivers change. It needs no Supabase: the tablet reads the patient from Ovok, so a name shows only when the Patient in Ovok has one.

| | Station (default) | Caregiver tablet |
| --- | --- | --- |
| `VITE_KIOSK_MODE` | `station` | `caregiver-tablet` |
| Sign-in | Email and password, once per shift | A QR badge or a six-digit PIN, at each hand-over |
| Patient | Whoever's card is scanned | The one the tablet is registered for |
| Access ends | At **End shift** | When the assignment ends, or at **Hand over** |

### 1. Prepare the back office

A project admin does this once, from your own back office. `ovok` is an `@ovok/core` client with the admin signed in; never put these calls in the tablet's app.

1. Keep [practitioner sign-in](https://docs.ovok.com/settings-and-features/settings/practitioner-login-enabled) and the [transaction bundles](https://docs.ovok.com/settings-and-features/features/transaction-bundles) feature on.
2. Give the caregivers an [access policy limited to `%patient`](https://docs.ovok.com/machines/caregiver-tablets#limit-the-access-policy-to-assigned-patients-server-side): Patient read, Observation read, search and create, and their own Practitioner read.
3. Register the tablet, create a badge, a PIN or both for each caregiver, and assign them to the patient:

   ```ts
   const tablet = await ovok.machines.create({ name: "Tablet room 12", kind: "caregiver", patientId });
   // Show tablet.setupCode.code to whoever sets the tablet up. It works once, for one hour.

   const { pin } = await ovok.practitioners.createPin(practitionerId);
   // Hand it to the caregiver in person. It is shown only here.

   const { badge } = await ovok.practitioners.createBadge(practitionerId);
   // Print it as a QR code, as below. It is shown only here too.

   await ovok.assignments.create({
     practitionerId,
     patientId,
     endsAt: "2027-01-10T14:00:00+01:00",
     maxExtensionMinutes: 60,
   });
   ```

#### Print and withdraw badges

A badge is a text of 43 characters, and its QR code holds exactly that text. Whoever has it can sign in as the caregiver while they have an assignment, so never put it in a URL, a log or a file. This prints one with the [`qr`](https://www.npmjs.com/package/qr) package the tablet scans with; `badgeSheet` is an empty element of your page:

```ts
import encodeQR from "qr";

async function printNewBadge(practitionerId: string, badgeSheet: HTMLElement) {
  const { badge } = await ovok.practitioners.createBadge(practitionerId);
  badgeSheet.innerHTML = encodeQR(badge, "svg");
  window.addEventListener("afterprint", () => badgeSheet.replaceChildren(), { once: true });
  window.print();
}
```

Print the code at least 4 cm wide, on white. A new badge or PIN replaces the earlier one at once. To see what a caregiver has, and to withdraw a lost badge or a PIN someone else knows:

```ts
const { pin, badge } = await ovok.practitioners.signInMethods(practitionerId);
// Each is { createdAt }, or null when the caregiver has none.

if (badge) await ovok.practitioners.withdrawBadge(practitionerId);
if (pin) await ovok.practitioners.withdrawPin(practitionerId);
```

- Withdrawing one leaves the other working. It does not close an open session: [end the assignment](https://docs.ovok.com/machines/manage#change-or-end-an-assignment) for that.
- `CAREGIVER_BADGE_NOT_FOUND` or `CAREGIVER_PIN_NOT_FOUND` means there is nothing left to withdraw, also when an earlier call did it and its answer was lost.

The same calls over HTTP are in [Set up a caregiver tablet](https://docs.ovok.com/machines/caregiver-tablets).

### 2. Start the tablet

```sh
npm ci
cp .env.example .env.local
```

Set `VITE_KIOSK_MODE=caregiver-tablet` and `VITE_OVOK_TENANT_CODE` in `.env.local`, and leave `VITE_SUPABASE_URL` as it is. Then run `npm run dev` and open http://localhost:5173.

1. Enter the set-up code. The tablet stays set up after a reload or a restart.
2. Tap **Scan badge** and hold the QR code up to the camera, or enter the PIN. Then record a reading.
3. Tap **Hand over** and sign in as the next caregiver.

### What to know

- **Set-up:** the SDK keeps the tablet's credential in `localStorage`, so load only scripts you trust. See [where the credential is kept](https://docs.ovok.com/machines/security#where-the-credential-is-kept).
- **Camera:** the browser asks for it at the first scan, and allows it only over HTTPS or on `localhost`. It is on only while the tablet scans, and no picture leaves the tablet. Without a camera, or when it is refused, the PIN still works.
- **Refused badges:** an unknown or withdrawn badge does not count towards the PIN lock. A QR code that is no badge is never sent to Ovok.
- **Wrong PINs:** the fifth refusal locks PIN sign-in on the tablet for 15 minutes, and later ones for longer. A badge still works then, and a new set-up code ends the lock sooner. The app never sends a PIN again by itself.
- **Offline:** readings wait in IndexedDB. They survive a reload and a hand-over, and go out [under the caregiver who took them](https://docs.ovok.com/machines/offline-readings). Do not clear the browser's data while readings wait.
- **Offline limits:** nobody can sign in without a connection, and 90 seconds without input signs the caregiver out, also while offline. The page itself is not stored for offline use: a reload needs the host that serves it.
- **The end of an assignment:** Ovok ends the session, not the app. A caregiver can extend it with their badge or PIN, up to the end the back office allows.

`src/lib/tablet-state.ts` lists every state of the tablet and what moves it to the next one.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the kiosk on port 5173. |
| `npm test` | Run the function, parser and tablet tests. |
| `npm run typecheck` | Run the strict TypeScript check. |
| `npm run build` | Type-check and build the kiosk. |
| `npm run check` | Run the tests and the build. |
| `npm run supabase -- <command>` | Run the Supabase CLI, for example `start`, `stop` or `db reset`. |

## Receive readings over HL7 v2 (optional)

Your Supabase can take every reading back from Ovok as an HL7 v2 message, through Ovok's HL7 agent. The register then holds the readings next to the people, as a hospital system would.

```text
Ovok ──wss──▶ HL7 agent ──MLLP──▶ receiver/ ──▶ Supabase readings
```

- The agent is Medplum's open-source `@medplum/agent`. It runs on your side and connects out to Ovok, so you open no inbound port.
- `receiver/` is a small MLLP server. It files each numeric value from Ovok's IHE PCD-01 `ORU^R01` into the `readings` table and answers `AA`. It answers `AR` for a malformed message or an unknown patient, and `AE` when a retry may work. A resend carries the same control id, so it never stores a reading twice.
- Make the connection with the register's identifier system as its patient identifier system. `PID-3` then carries the pseudonym, and the receiver files the reading under the right patient without any other ID.

1. As a project admin, create the connection. Send only the panel and the heart rate, so each reading arrives once:

   ```sh
   curl -X POST https://api.sandbox.ovok.com/v1/hl7-connections \
     -H "Authorization: Bearer $OVOK_ADMIN_TOKEN" -H 'Content-Type: application/json' \
     -d '{"name":"Kiosk CIS","destination":"mllp://127.0.0.1:2575",
          "patientIdentifierSystem":"https://kiosk.example.org/patient-id",
          "criteria":"Observation?code=http://loinc.org|85354-9,http://loinc.org|8867-4"}'
   ```

2. Copy `.env.receiver.example` to `.env.receiver.local`, set the service role key from `npm run supabase -- status`, and start the receiver with `npm run receiver`.
3. Run the agent in its own folder, with the four values the connection answered once in `agent.properties` (`baseUrl`, `clientId`, `clientSecret`, `agentId`, one `key=value` per line):

   ```sh
   npm install @medplum/agent@5.0.13
   node node_modules/@medplum/agent/dist/cjs/index.cjs
   ```

   The agent signs in and opens `wss://api.sandbox.ovok.com/ws/agent`. On Windows, use Medplum's agent installer instead.

Details: [Receive readings over HL7 v2](https://docs.ovok.com/guides/staffed-kiosk/receive-readings-over-hl7).

## Self-hosting

Run Supabase on your own servers with its Docker Compose setup, apply `supabase/migrations`, and deploy `supabase/functions/patients` to the functions service with the same three variables. Serve the kiosk's `dist/` over HTTPS. See [Run it on the ward](https://docs.ovok.com/guides/staffed-kiosk/run-it-on-the-ward).

> **Example only.** This application is not for clinical use. Use test records, and verify your project, policies, devices and applicable requirements before you use real data.

## License

Apache-2.0. See [LICENSE](LICENSE).
