import type { BloodPressureReading } from "../lib/blood-pressure";

export type Recent = { state: "loading" } | { state: "ready"; readings: BloodPressureReading[] } | { state: "failed" };

const takenAt = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

type Props = {
  recent: Recent;
  /** Readings kept on the tablet. With them, even an empty list, each row shows its status. */
  waiting?: BloodPressureReading[];
};

export default function RecentReadings({ recent, waiting }: Props) {
  const saved = recent.state === "ready" ? recent.readings : [];
  const isEmpty = recent.state === "ready" && saved.length === 0 && !waiting?.length;
  const rows = [
    ...(waiting ?? []).map((reading) => ({ reading, status: "Waiting to be sent" })),
    ...saved.map((reading) => ({ reading, status: "Saved" })),
  ];

  return (
    <section className="recent" aria-labelledby="recent-title" aria-busy={recent.state === "loading"}>
      <h2 id="recent-title">{waiting ? "Recent readings" : "Recent readings in Ovok"}</h2>
      {recent.state === "loading" && (
        <div className="loading-lines" aria-hidden="true">
          <span />
          <span />
        </div>
      )}
      {recent.state === "failed" && <p className="muted">Recent readings could not be loaded.</p>}
      {isEmpty && (
        <div className="empty">
          <p className="empty-title">No readings yet</p>
          <p className="muted">Readings recorded for this patient will appear here.</p>
        </div>
      )}
      {rows.length > 0 && (
        <div className="table-frame">
          <table>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">{waiting ? "Status" : "Reading"}</th>
                <th scope="col" className="numeric">Value</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ reading, status }) => (
                <tr key={reading.id}>
                  <td className="when">
                    <time dateTime={reading.takenAt}>{takenAt.format(new Date(reading.takenAt))}</time>
                  </td>
                  <td className="reading-name">{waiting ? status : "Blood pressure"}</td>
                  <td className="numeric">
                    {reading.systolic}/{reading.diastolic}
                    <span className="unit-inline">mmHg</span>
                    {reading.pulse !== null && (
                      <span className="secondary-value">
                        {reading.pulse}
                        <span className="unit-inline">bpm</span>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
