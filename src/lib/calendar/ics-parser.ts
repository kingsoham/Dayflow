export interface ParsedCalendarHoliday {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  description: string;
  country: string;
  source: "google_calendar" | "google_calendar_ics" | "nager_date";
}

function unescapeIcsText(value: string): string {
  return value
    .replaceAll("\\n", " ")
    .replaceAll("\\N", " ")
    .replaceAll("\\,", ",")
    .replaceAll("\\;", ";")
    .replaceAll("\\\\", "\\")
    .trim();
}

/**
 * Parses an RFC 5545 .ics feed (such as Google Calendar's public holiday feeds)
 * into clean holiday records filtered to a given year.
 */
export function parseIcsHolidays(
  icsText: string,
  country: string,
  year: number
): ParsedCalendarHoliday[] {
  // Unfold folded lines per RFC 5545 (CRLF or LF followed by space or tab)
  const unfolded = icsText.replace(/\r?\n[ \t]/g, "");
  const lines = unfolded.split(/\r?\n/);

  const yearPrefix = `${year}-`;
  const results: ParsedCalendarHoliday[] = [];
  const seen = new Set<string>();

  let inEvent = false;
  let summary = "";
  let description = "";
  let date = "";
  let uid = "";

  for (const line of lines) {
    if (line === "BEGIN:VEVENT") {
      inEvent = true;
      summary = "";
      description = "";
      date = "";
      uid = "";
      continue;
    }

    if (line === "END:VEVENT") {
      if (inEvent && summary && date.startsWith(yearPrefix)) {
        const key = `${date}:${summary.toLowerCase()}`;
        if (!seen.has(key)) {
          seen.add(key);
          results.push({
            id: uid || `gcal-${country}-${date}-${results.length}`,
            title: unescapeIcsText(summary),
            date,
            description: unescapeIcsText(description),
            country,
            source: "google_calendar_ics",
          });
        }
      }
      inEvent = false;
      continue;
    }

    if (!inEvent) continue;

    if (line.startsWith("SUMMARY:") || line.startsWith("SUMMARY;")) {
      const idx = line.indexOf(":");
      if (idx !== -1) summary = line.slice(idx + 1);
    } else if (line.startsWith("DESCRIPTION:") || line.startsWith("DESCRIPTION;")) {
      const idx = line.indexOf(":");
      if (idx !== -1) description = line.slice(idx + 1);
    } else if (line.startsWith("UID:")) {
      uid = line.slice(4).trim();
    } else if (line.startsWith("DTSTART")) {
      const idx = line.indexOf(":");
      if (idx !== -1) {
        const raw = line.slice(idx + 1).trim();
        const match = raw.match(/^(\d{4})(\d{2})(\d{2})/);
        if (match) {
          date = `${match[1]}-${match[2]}-${match[3]}`;
        }
      }
    }
  }

  return results.sort((a, b) => a.date.localeCompare(b.date));
}
