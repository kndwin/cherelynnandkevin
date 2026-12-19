const escapeCalendarText = (value: string): string =>
  value.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");

// Fold by UTF-8 octets, keeping code points intact and counting the continuation space.
const foldCalendarLine = (line: string): string => {
  const encoder = new TextEncoder();
  let result = "";
  let octets = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (octets + size > 75) {
      result += "\r\n ";
      octets = 1;
    }
    result += character;
    octets += size;
  }
  return result;
};

interface CalendarTimelineItem {
  readonly time: string;
  readonly title: string;
}

// Sydney is UTC+10 on 4 September 2027.
const start = "20270904T033000Z";
const end = "20270904T110000Z";
const title = "Kevin & Cherelynn’s Wedding";
const venue = "Ravensthorpe Estate";
const website = "https://cherelynnandkevin.com";
const describeWedding = (timeline: readonly CalendarTimelineItem[]) =>
  [
    "Dress code: Garden formal attire. Western, Indian, or Vietnamese traditional dress welcomed.",
    `Wedding website: ${website}`,
    timeline.map(({ time, title }) => `${time} — ${title}`).join("\n"),
  ].join("\n\n");

export const googleCalendarUrl = (timeline: readonly CalendarTimelineItem[]) => {
  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${start}/${end}`,
    ctz: "Australia/Sydney",
    location: venue,
    details: describeWedding(timeline),
  });
  return `https://calendar.google.com/calendar/render?${query}`;
};

const createWeddingCalendar = (timeline: readonly CalendarTimelineItem[], now = new Date()): string => {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Kevin and Cherelynn//Wedding//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    "UID:kevin-cherelynn-wedding-20270904@cherelynnandkevin.com",
    `DTSTAMP:${now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z")}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escapeCalendarText(title)}`,
    `LOCATION:${escapeCalendarText(venue)}`,
    `DESCRIPTION:${escapeCalendarText(describeWedding(timeline))}`,
    "URL:https://ravensthorpe.com.au/",
    "END:VEVENT",
    "END:VCALENDAR",
  ].map(foldCalendarLine).join("\r\n") + "\r\n";
};

export { createWeddingCalendar };
