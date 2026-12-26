import { headers } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { getAuth } from "@/lib/auth";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security/rate-limit";

interface GoogleCalendarApiEvent {
  id?: string;
  summary?: string;
  description?: string;
  htmlLink?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
}

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(`gcal:${getClientIp(request)}`, 30, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const apiKey = process.env.GOOGLE_CALENDAR_API_KEY;
  const calendarId = process.env.GOOGLE_CALENDAR_ID;

  if (!apiKey || !calendarId) {
    return NextResponse.json({
      configured: false,
      events: [],
    });
  }

  // Require an authenticated session before exposing a configured personal calendar.
  if (isDatabaseConfigured()) {
    const session = await getAuth().api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const { searchParams } = new URL(request.url);
  const rawYear = Number(searchParams.get("year") ?? new Date().getFullYear());
  const year =
    Number.isInteger(rawYear) && rawYear >= 2000 && rawYear <= 2035
      ? rawYear
      : new Date().getFullYear();

  try {
    const timeMin = encodeURIComponent(`${year}-01-01T00:00:00Z`);
    const timeMax = encodeURIComponent(`${year}-12-31T23:59:59Z`);
    const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
      calendarId
    )}/events?key=${encodeURIComponent(
      apiKey
    )}&singleEvents=true&orderBy=startTime&timeMin=${timeMin}&timeMax=${timeMax}&maxResults=250`;

    const res = await fetch(url, { next: { revalidate: 300 } });
    if (!res.ok) {
      return NextResponse.json(
        { configured: true, events: [], error: "Google Calendar API request failed." },
        { status: 502 }
      );
    }

    const json = (await res.json()) as { items?: GoogleCalendarApiEvent[] };
    const events = (json.items ?? [])
      .filter((item) => Boolean(item.summary && (item.start?.date || item.start?.dateTime)))
      .map((item, idx) => {
        const startRaw = item.start?.dateTime ?? item.start?.date ?? "";
        const timeMatch = item.start?.dateTime?.match(/T(\d{2}:\d{2})/);
        return {
          id: item.id ?? `gcal-user-${idx}`,
          title: item.summary!.trim(),
          description: (item.description ?? "").trim(),
          date: startRaw.slice(0, 10),
          startTime: timeMatch?.[1] ?? "",
          htmlLink: item.htmlLink ?? "",
        };
      });

    return NextResponse.json({
      configured: true,
      events,
    });
  } catch {
    return NextResponse.json(
      { configured: true, events: [], error: "Unable to reach Google Calendar API." },
      { status: 502 }
    );
  }
}
