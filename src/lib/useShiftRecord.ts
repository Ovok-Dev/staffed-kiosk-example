import { useCallback, useEffect, useRef, useState } from "react";
import type { Patient, Practitioner } from "@medplum/fhirtypes";
import type { OutboxSnapshot } from "@ovok/core";

import type { Recent } from "../components/RecentReadings";
import type { BloodPressureReading } from "./blood-pressure";
import { ovok } from "./ovok";
import { recentBloodPressure, waitingBloodPressure } from "./readings";

export type ShiftRecord = {
  patient: Patient | null;
  caregiver: Practitioner | null;
  recent: Recent;
  waiting: BloodPressureReading[];
  outbox: OutboxSnapshot | null;
};

/** What the shift screen shows, read again when a waiting reading was sent and when the network returns. */
export function useShiftRecord(patientId: string, caregiverId: string): ShiftRecord {
  const [patient, setPatient] = useState<Patient | null>(null);
  const [caregiver, setCaregiver] = useState<Practitioner | null>(null);
  const [recent, setRecent] = useState<Recent>({ state: "loading" });
  const [waiting, setWaiting] = useState<BloodPressureReading[]>([]);
  const [outbox, setOutbox] = useState<OutboxSnapshot | null>(null);
  const pendingBefore = useRef(0);

  const load = useCallback(() => {
    // A failed read keeps what is already on screen; the next load tries again.
    const keepShown = () => undefined;
    ovok.fhir.read("Patient", patientId).then(setPatient, keepShown);
    ovok.fhir.read("Practitioner", caregiverId).then(setCaregiver, keepShown);
    recentBloodPressure(patientId).then(
      (readings) => setRecent({ state: "ready", readings }),
      () => setRecent((shown) => (shown.state === "ready" ? shown : { state: "failed" })),
    );
  }, [patientId, caregiverId]);

  useEffect(() => {
    load();
    window.addEventListener("online", load);
    return () => window.removeEventListener("online", load);
  }, [load]);

  useEffect(
    () =>
      ovok.outbox.subscribe((snapshot) => {
        setOutbox(snapshot);
        void waitingBloodPressure().then(setWaiting);
        if (snapshot.pending < pendingBefore.current) load();
        pendingBefore.current = snapshot.pending;
      }),
    [load],
  );

  return { patient, caregiver, recent, waiting, outbox };
}
