import { NextResponse, type NextRequest } from "next/server";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security/rate-limit";
import {
  parseIcsHolidays,
  type ParsedCalendarHoliday,
} from "@/lib/calendar/ics-parser";

const COUNTRY_CALENDAR_IDS: Record<string, string> = {
  IN: "en.indian#holiday@group.v.calendar.google.com",
  US: "en.usa#holiday@group.v.calendar.google.com",
  GB: "en.uk#holiday@group.v.calendar.google.com",
  CA: "en.canadian#holiday@group.v.calendar.google.com",
  AU: "en.australian#holiday@group.v.calendar.google.com",
  DE: "en.german#holiday@group.v.calendar.google.com",
  JP: "en.japanese#holiday@group.v.calendar.google.com",
};

interface GoogleEventItem {
  id?: string;
  summary?: string;
  description?: string;
  start?: { date?: string; dateTime?: string };
}

interface NagerHolidayItem {
  date?: string;
  name?: string;
  localName?: string;
}

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(`holidays:${getClientIp(request)}`, 60, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const { searchParams } = new URL(request.url);
  const rawCountry = (searchParams.get("country") ?? "IN").toUpperCase();
  const country = rawCountry in COUNTRY_CALENDAR_IDS ? rawCountry : "IN";
  const rawYear = Number(searchParams.get("year") ?? new Date().getFullYear());
  const year =
    Number.isInteger(rawYear) && rawYear >= 2000 && rawYear <= 2035
      ? rawYear
      : new Date().getFullYear();

  const calendarId = COUNTRY_CALENDAR_IDS[country];
  const apiKey = process.env.GOOGLE_CALENDAR_API_KEY;

  // 1. Official Google Calendar API v3 when API key is configured
  if (apiKey) {
    const v3Controller = new AbortController();
    const v3Timeout = setTimeout(() => v3Controller.abort(), 7000);
    try {
      const timeMin = encodeURIComponent(`${year - 1}-12-31T00:00:00Z`);
      const timeMax = encodeURIComponent(`${year + 1}-01-01T23:59:59Z`);
      const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        calendarId
      )}/events?key=${encodeURIComponent(
        apiKey
      )}&singleEvents=true&orderBy=startTime&timeMin=${timeMin}&timeMax=${timeMax}`;

      const res = await fetch(url, {
        signal: v3Controller.signal,
        next: { revalidate: 86400 },
      });
      if (res.ok) {
        const json = (await res.json()) as { items?: GoogleEventItem[] };
        const holidays: ParsedCalendarHoliday[] = (json.items ?? [])
          .filter((item) => Boolean(item.summary && (item.start?.date || item.start?.dateTime)))
          .map((item, idx) => ({
            id: item.id ?? `gcal-v3-${country}-${idx}`,
            title: item.summary!.trim(),
            date: (item.start?.date ?? item.start?.dateTime ?? "").slice(0, 10),
            description: (item.description ?? "Public holiday").trim(),
            country,
            source: "google_calendar" as const,
          }))
          .filter((h) => h.date.startsWith(String(year)));

        if (holidays.length > 0) {
          return NextResponse.json({
            country,
            year,
            source: "google_calendar",
            holidays,
          });
        }
      }
    } catch {
      // Fall through to official public Google Calendar ICS feed.
    } finally {
      clearTimeout(v3Timeout);
    }
  }

  // 2. Official public Google Calendar holiday .ics feed (no API key required)
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const icsUrl = `https://calendar.google.com/calendar/ical/${encodeURIComponent(
      calendarId
    )}/public/basic.ics`;
    const res = await fetch(icsUrl, {
      signal: controller.signal,
      next: { revalidate: 86400 },
    });
    if (res.ok) {
      const text = await res.text();
      const holidays = parseIcsHolidays(text, country, year);
      if (holidays.length > 0) {
        return NextResponse.json({
          country,
          year,
          source: "google_calendar_ics",
          holidays,
        });
      }
    }
  } catch {
    // Fall through to Nager.Date fallback.
  } finally {
    clearTimeout(timeout);
  }

  // 3. Nager.Date fallback (from public-apis)
  const nagerController = new AbortController();
  const nagerTimeout = setTimeout(() => nagerController.abort(), 7000);
  try {
    const res = await fetch(
      `https://date.nager.at/api/v3/PublicHolidays/${year}/${country}`,
      { signal: nagerController.signal, next: { revalidate: 86400 } }
    );
    if (res.ok && res.status !== 204) {
      const json = (await res.json()) as NagerHolidayItem[];
      const holidays: ParsedCalendarHoliday[] = json
        .filter((h) => h.date && h.name)
        .map((h, idx) => ({
          id: `nager-${country}-${h.date}-${idx}`,
          title: h.name!.trim(),
          date: h.date!,
          description: h.localName && h.localName !== h.name ? h.localName : "Public holiday",
          country,
          source: "nager_date",
        }));
      return NextResponse.json({
        country,
        year,
        source: "nager_date",
        holidays,
      });
    }
  } catch {
    // Return empty cleanly.
  } finally {
    clearTimeout(nagerTimeout);
  }

  return NextResponse.json({
    country,
    year,
    source: "unavailable",
    holidays: [],
  });
}
