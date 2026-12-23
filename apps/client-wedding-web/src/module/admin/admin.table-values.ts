export const facebookFilterLabel = (value: boolean) => value ? "Yes" : "No";
export const matchesFacebookFilter = (value: boolean, selected: boolean[]) => !selected.length || selected.includes(value);

export function compareFacebookGuests(a: { facebookGroupAdded: boolean; displayName: string; id: string }, b: { facebookGroupAdded: boolean; displayName: string; id: string }) {
  return Number(a.facebookGroupAdded) - Number(b.facebookGroupAdded) || a.displayName.localeCompare(b.displayName) || a.id.localeCompare(b.id);
}

export function projectedAttendance(guests: readonly { invitationStatus: string; rsvpStatus: string; projectedRsvp: string }[]) {
  const counts = { attending: 0, declining: 0, unknown: 0 };
  for (const guest of guests) {
    if (guest.invitationStatus !== "Yes") continue;
    const answer = guest.rsvpStatus || guest.projectedRsvp;
    if (answer === "Yes") counts.attending++;
    else if (answer === "No") counts.declining++;
    else counts.unknown++;
  }
  return counts;
}

export function projectedRsvpLabel(value: string) {
  return value === "Yes" ? "Likely yes" : value === "No" ? "Likely no" : "Unset";
}

export function matchesGuestFilter(value: string, selected: string[]) {
  return !selected.length || selected.includes(value);
}
