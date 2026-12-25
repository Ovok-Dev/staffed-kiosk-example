import type { Assignment } from "@ovok/core";

const EXTENSION_STEP_MS = 15 * 60_000;

/** The assignment with the latest end, now or once extended; two for one patient may overlap. */
export function lastBy(field: "endsAt" | "latestEndsAt", assignments: readonly Assignment[]): Assignment | null {
  return assignments.reduce<Assignment | null>(
    (last, candidate) => (last && Date.parse(last[field]) >= Date.parse(candidate[field]) ? last : candidate),
    null,
  );
}

/** The ends a caregiver can choose: every quarter of an hour past the current end, then the latest one allowed. */
export function extensionEnds(currentEnd: string, latestEnd: string): string[] {
  const latest = Date.parse(latestEnd);
  const ends: string[] = [];
  for (let end = Date.parse(currentEnd) + EXTENSION_STEP_MS; end < latest; end += EXTENSION_STEP_MS) {
    ends.push(new Date(end).toISOString());
  }
  return latest > Date.parse(currentEnd) ? [...ends, latestEnd] : [];
}
