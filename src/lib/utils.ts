import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getGreeting(
  date: Date = new Date(),
  timeZone?: string
): string {
  let hour = date.getHours();
  if (timeZone) {
    try {
      const formatted = new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        hour12: false,
        timeZone,
      }).format(date);
      const parsed = Number(formatted);
      if (Number.isFinite(parsed)) hour = parsed % 24;
    } catch {
      // Fallback to OS local timezone.
    }
  }
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function toLocalIsoDate(
  date: Date = new Date(),
  timeZone?: string
): string {
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone,
      }).formatToParts(date);
      const y = parts.find((p) => p.type === "year")?.value;
      const m = parts.find((p) => p.type === "month")?.value;
      const d = parts.find((p) => p.type === "day")?.value;
      if (y && m && d) return `${y}-${m}-${d}`;
    } catch {
      // Fallback to OS local timezone.
    }
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatShortDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  const trimmed = dateStr.trim();
  if (!trimmed) return "";
  const date = new Date(trimmed.length === 10 ? `${trimmed}T00:00:00` : trimmed);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(date);
}

/**
 * Formats an "HH:mm" 24-hour string according to user preference ("12h" or "24h").
 */
export function formatTimeDisplay(
  hhmm: string | null | undefined,
  format: "12h" | "24h" = "12h"
): string {
  if (!hhmm) return "";
  const trimmed = hhmm.trim();
  const m = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return trimmed;
  const h = Number(m[1]);
  const min = m[2];
  if (h < 0 || h > 23) return trimmed;
  if (format === "24h") {
    return `${String(h).padStart(2, "0")}:${min}`;
  }
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${min} ${suffix}`;
}

/**
 * Returns a normalized http/https URL string, or null for unsafe/invalid URLs
 * (blocks javascript:, data:, vbscript:, etc.).
 */
export function safeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Escapes a CSV cell and neutralizes spreadsheet formula injection
 * (=, +, -, @, tab, CR, including after leading whitespace) by prefixing with a single quote.
 */
export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? "");
  const safe = /^\s*[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}
