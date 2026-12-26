import { describe, expect, it } from "vitest";
import { parseIcsHolidays } from "@/lib/calendar/ics-parser";

const SAMPLE_ICS = [
  "BEGIN:VCALENDAR",
  "BEGIN:VEVENT",
  "DTSTART;VALUE=DATE:20260126",
  "UID:ind-republic-2026",
  "SUMMARY:Republic Day",
  "DESCRIPTION:Public holiday in ",
  " India celebrating the Constitution.",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "DTSTART;VALUE=DATE:20261002",
  "UID:ind-gandhi-2026",
  "SUMMARY:Mahatma Gandhi Jayanti",
  "DESCRIPTION:Public holiday\\, nationwide.",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "DTSTART;VALUE=DATE:20251225",
  "UID:old-christmas",
  "SUMMARY:Christmas Day",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

describe("parseIcsHolidays", () => {
  it("parses and filters events to the requested year", () => {
    const items = parseIcsHolidays(SAMPLE_ICS, "IN", 2026);
    expect(items).toHaveLength(2);
    expect(items[0].date).toBe("2026-01-26");
    expect(items[0].title).toBe("Republic Day");
    expect(items[0].description).toBe("Public holiday in India celebrating the Constitution.");
    expect(items[1].date).toBe("2026-10-02");
    expect(items[1].description).toBe("Public holiday, nationwide.");
  });

  it("returns empty array when no events match the year", () => {
    expect(parseIcsHolidays(SAMPLE_ICS, "IN", 2030)).toEqual([]);
  });
});
