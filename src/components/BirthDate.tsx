const dateOfBirth = new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeZone: "UTC" });

/** A date of birth with the age today, for the identity check. */
export default function BirthDate({ birthDate }: { birthDate: string }) {
  return (
    <>
      {dateOfBirth.format(new Date(`${birthDate}T00:00:00Z`))}
      <span className="age"> · {ageOn(birthDate, new Date())} years</span>
    </>
  );
}

function ageOn(birthDate: string, day: Date): number {
  const [year = 0, month = 1, date = 1] = birthDate.split("-").map(Number);
  const hadBirthday = day.getMonth() + 1 > month || (day.getMonth() + 1 === month && day.getDate() >= date);
  return day.getFullYear() - year - (hadBirthday ? 0 : 1);
}
