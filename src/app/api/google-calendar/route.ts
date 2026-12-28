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
  const apiKey = process.env.GOOGLE_CALENDAR_API_KEY;
  const calendarId = process.env.GOOGLE_CALENDAR_ID;

  if (!apiKey || !calendarId) {
    return NextResponse.json({
      configured: false,
      events: [],
    });
  }

  // Strictly require configured auth + valid session before exposing a calendar.
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let userId: string;
  try {
    const session = await getAuth().api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    userId = session.user.id;
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = checkRateLimit(`gcal:${userId}:${getClientIp(request)}`, 30, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const { searchParams } = new URL(request.url);
  const rawYear = Number(searchParams.get("year") ?? new Date().getFullYear());
  const year =
    Number.isInteger(rawYear) && rawYear >= 2000 && rawYear <= 2035
      ? rawYear
      : new Date().getFullYear();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const timeMin = encodeURIComponent(`${year - 1}-12-31T00:00:00Z`);
    const timeMax = encodeURIComponent(`${year + 1}-01-01T23:59:59Z`);
    const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
      calendarId
    )}/events?key=${encodeURIComponent(
      apiKey
    )}&singleEvents=true&orderBy=startTime&timeMin=${timeMin}&timeMax=${timeMax}&maxResults=250`;

    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 300 },
    });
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
  } finally {
    clearTimeout(timeout);
  }
}
