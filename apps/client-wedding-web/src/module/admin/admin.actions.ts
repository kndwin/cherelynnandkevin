import type { AdminGuestView } from "./admin.ui.tsx";
import { withGuestNamesInSearch } from "../check-in/check-in.url.ts";

export function invitationLink(name: string) {
  const parts = name.trim().split(/\s+/);
  const last = parts.pop();
  if (!last || !parts.length) return null;
  return location.origin + "/" + withGuestNamesInSearch("", parts.join(" "), last);
}

export function downloadGuests(rows: AdminGuestView[]) {
  const records = [
    ["Guest","Nickname","Side","Type","Invited","Notified","RSVP","Projected RSVP","Email","Dietary requirements","RSVP notes"],
    ...rows.map(g => [g.displayName,g.nickname,g.ownerKey,g.guestType,g.invitationStatus,g.facebookGroupAdded ? "Yes":"No",g.rsvpStatus,g.projectedRsvp,g.rsvpEmail,g.dietaryRequirements ?? "",g.rsvpNotes])
  ];
  const csv = records.map(row => row.map(value => {
    const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"','""') + '"';
  }).join(",")).join("\r\n");
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(new Blob(["\ufeff", csv], {type:"text/csv;charset=utf-8"}));
  anchor.download = "wedding-guests.csv";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
}
