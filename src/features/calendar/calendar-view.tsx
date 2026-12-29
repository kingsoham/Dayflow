"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  X,
  Globe,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import {
  createCalendarEvent,
  softDeleteCalendarEvent,
} from "@/lib/storage/local-store";
import { useLocalDb } from "@/lib/storage/use-local-db";
import {
  CALENDAR_CATEGORY_META,
  type CalendarCategory,
} from "@/lib/storage/types";
import type { ParsedCalendarHoliday } from "@/lib/calendar/ics-parser";
import { notifySuccess, useAppSettings } from "@/lib/storage/settings-store";
import {
  cn,
  formatShortDate,
  formatTimeDisplay,
  safeExternalUrl,
  toLocalIsoDate,
} from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  EventBannerArt,
  MonthHeaderStrip,
  type BannerKind,
} from "./calendar-artwork";

type ViewMode = "month" | "week" | "day" | "agenda";

interface UnifiedCalendarItem {
  id: string;
  source:
    | "event"
    | "task"
    | "project"
    | "hackathon"
    | "exam"
    | "revision"
    | "holiday"
    | "google";
  title: string;
  description?: string;
  date: string;
  category: CalendarCategory | "holiday";
  time?: string;
  href?: string;
  externalUrl?: string;
  sourceLabel: string;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_SHORT = ["S", "M", "T", "W", "T", "F", "S"];

const COUNTRIES = [
  { code: "IN", label: "India" },
  { code: "US", label: "United States" },
  { code: "GB", label: "United Kingdom" },
  { code: "CA", label: "Canada" },
  { code: "AU", label: "Australia" },
  { code: "DE", label: "Germany" },
  { code: "JP", label: "Japan" },
];

const COUNTRY_STORAGE_KEY = "dayflow_calendar_country_v1";

function toIsoDate(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function CalendarView() {
  const db = useLocalDb();
  const settings = useAppSettings();
  const todayStr = useMemo(() => toLocalIsoDate(), []);

  const [cursor, setCursor] = useState(() => new Date());
  const [view, setView] = useState<ViewMode>("month");
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  // Country holiday sync state (hydrated via useSyncExternalStore to avoid SSR mismatch)
  const storedCountry = useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener("storage", onStoreChange);
      return () => window.removeEventListener("storage", onStoreChange);
    },
    () => {
      try {
        return window.localStorage.getItem(COUNTRY_STORAGE_KEY) || "IN";
      } catch {
        return "IN";
      }
    },
    () => "IN"
  );
  const [countryOverride, setCountryOverride] = useState<string | null>(null);
  const country = countryOverride ?? storedCountry;
  const setCountry = (next: string) => setCountryOverride(next);
  const [showHolidays, setShowHolidays] = useState(true);
  const [holidays, setHolidays] = useState<ParsedCalendarHoliday[]>([]);
  const [holidaySource, setHolidaySource] = useState<string>("");
  const [loadingHolidays, setLoadingHolidays] = useState(false);

  // Optional user Google Calendar API v3 sync state
  const [googleEvents, setGoogleEvents] = useState<
    Array<{
      id: string;
      title: string;
      description: string;
      date: string;
      startTime: string;
      htmlLink: string;
    }>
  >([]);

  // Category visibility filters
  const [hiddenLayers, setHiddenLayers] = useState<Record<string, boolean>>({});

  // Create & Detail modals
  const [createOpen, setCreateOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<UnifiedCalendarItem | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(todayStr);
  const [time, setTime] = useState("");
  const [category, setCategory] = useState<CalendarCategory>("personal");

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  // Fetch official public holidays (Google Calendar API v3 -> Google ICS -> Nager.Date)
  useEffect(() => {
    let active = true;
    async function load() {
      setLoadingHolidays(true);
      try {
        const res = await fetch(
          `/api/calendar-holidays?year=${year}&country=${encodeURIComponent(country)}`
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          holidays?: ParsedCalendarHoliday[];
          source?: string;
        };
        if (active) {
          setHolidays(Array.isArray(json.holidays) ? json.holidays : []);
          setHolidaySource(json.source ?? "");
        }
      } catch {
        if (active) setHolidays([]);
      } finally {
        if (active) setLoadingHolidays(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [year, country]);

  // Fetch optional personal Google Calendar API v3 events
  useEffect(() => {
    let active = true;
    async function loadGoogle() {
      try {
        const res = await fetch(`/api/google-calendar?year=${year}`);
        if (!res.ok) return;
        const json = (await res.json()) as {
          events?: typeof googleEvents;
        };
        if (active) {
          setGoogleEvents(Array.isArray(json.events) ? json.events : []);
        }
      } catch {
        // Silent when not configured.
      }
    }
    void loadGoogle();
    return () => {
      active = false;
    };
  }, [year]);

  function handleCountryChange(next: string) {
    setCountry(next);
    try {
      window.localStorage.setItem(COUNTRY_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota errors.
    }
  }

  function toggleLayer(key: string) {
    setHiddenLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  // Unified projection
  const allItems = useMemo<UnifiedCalendarItem[]>(() => {
    const out: UnifiedCalendarItem[] = [];

    if (showHolidays) {
      for (const h of holidays) {
        out.push({
          id: `hol-${h.id}`,
          source: "holiday",
          title: h.title,
          description: h.description || "Public holiday",
          date: h.date,
          category: "holiday",
          sourceLabel:
            h.source === "google_calendar"
              ? "Google Calendar API"
              : h.source === "google_calendar_ics"
                ? "Google Calendar Holidays"
                : "Public Holiday API",
        });
      }
    }

    for (const ge of googleEvents) {
      out.push({
        id: `gcal-${ge.id}`,
        source: "google",
        title: ge.title,
        description: ge.description,
        date: ge.date,
        category: "personal",
        time: ge.startTime || undefined,
        externalUrl: ge.htmlLink || undefined,
        sourceLabel: "Google Calendar",
      });
    }

    for (const ev of db.calendar_events) {
      if (!ev.deleted_at) {
        out.push({
          id: ev.id,
          source: "event",
          title: ev.title,
          description: ev.description,
          date: ev.event_date,
          category: ev.category,
          time: ev.start_time || undefined,
          sourceLabel: "DAYFLOW Event",
        });
      }
    }

    for (const t of db.tasks) {
      if (!t.deleted_at && t.status !== "completed" && t.due_date) {
        out.push({
          id: `task-${t.id}`,
          source: "task",
          title: t.title,
          description: t.description,
          date: t.due_date,
          category: "task",
          href: "/tasks",
          sourceLabel: "Task due date",
        });
      }
    }

    for (const p of db.projects) {
      if (!p.deleted_at && p.deadline) {
        out.push({
          id: `proj-${p.id}`,
          source: "project",
          title: `${p.name} deadline`,
          description: p.description,
          date: p.deadline,
          category: "deadline",
          href: `/projects/${p.id}`,
          sourceLabel: "Project deadline",
        });
      }
    }

    for (const h of db.hackathons) {
      if (h.deleted_at) continue;
      if (h.registration_deadline && h.status === "interested") {
        out.push({
          id: `hack-reg-${h.id}`,
          source: "hackathon",
          title: `${h.name} (reg deadline)`,
          description: h.idea || h.organizer || undefined,
          date: h.registration_deadline,
          category: "deadline",
          href: "/hackathons",
          sourceLabel: "Hackathon registration",
        });
      }
      if (h.start_date) {
        out.push({
          id: `hack-start-${h.id}`,
          source: "hackathon",
          title: `${h.name}${h.end_date && h.end_date !== h.start_date ? " starts" : ""}`,
          description: h.idea || h.organizer || undefined,
          date: h.start_date,
          category: "milestone",
          href: "/hackathons",
          sourceLabel: "Hackathon",
        });
      }
    }

    for (const s of db.subjects) {
      if (!s.deleted_at && s.exam_date) {
        out.push({
          id: `exam-${s.id}`,
          source: "exam",
          title: `${s.name} Exam`,
          description: s.description,
          date: s.exam_date,
          category: "exam",
          href: "/studies",
          sourceLabel: "Study exam",
        });
      }
    }

    for (const tp of db.study_topics) {
      if (!tp.deleted_at && tp.revision_date && tp.status !== "completed") {
        out.push({
          id: `rev-${tp.id}`,
          source: "revision",
          title: `Revise: ${tp.title}`,
          description: tp.remarks || tp.description,
          date: tp.revision_date,
          category: "study",
          href: "/studies",
          sourceLabel: "Revision reminder",
        });
      }
    }

    return out.sort((a, b) => a.date.localeCompare(b.date));
  }, [db, holidays, googleEvents, showHolidays]);

  const visibleItems = useMemo(
    () => allItems.filter((item) => !hiddenLayers[item.category]),
    [allItems, hiddenLayers]
  );

  const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}-`;
  const monthItems = useMemo(
    () => visibleItems.filter((it) => it.date.startsWith(monthPrefix)),
    [visibleItems, monthPrefix]
  );
  const monthHolidayCount = monthItems.filter((i) => i.source === "holiday").length;
  const monthEventCount = monthItems.length - monthHolidayCount;

  const weekStartsMonday = settings.weekStartsOn === "monday";
  const orderedWeekdays = weekStartsMonday
    ? [...WEEKDAYS.slice(1), WEEKDAYS[0]]
    : WEEKDAYS;
  const rawFirstDay = new Date(year, month, 1).getDay();
  const firstDay = weekStartsMonday ? (rawFirstDay + 6) % 7 : rawFirstDay;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(cursor);

  const weekDays = useMemo(() => {
    const base = new Date(`${selectedDate}T00:00:00`);
    const weekStart = new Date(base);
    const offset = weekStartsMonday ? (base.getDay() + 6) % 7 : base.getDay();
    weekStart.setDate(base.getDate() - offset);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      return toIsoDate(d.getFullYear(), d.getMonth(), d.getDate());
    });
  }, [selectedDate, weekStartsMonday]);

  function stepPeriod(dir: -1 | 1) {
    if (view === "week") {
      const d = new Date(`${selectedDate}T00:00:00`);
      d.setDate(d.getDate() + dir * 7);
      setSelectedDate(toIsoDate(d.getFullYear(), d.getMonth(), d.getDate()));
      setCursor(new Date(d.getFullYear(), d.getMonth(), 1));
    } else if (view === "day") {
      const d = new Date(`${selectedDate}T00:00:00`);
      d.setDate(d.getDate() + dir);
      setSelectedDate(toIsoDate(d.getFullYear(), d.getMonth(), d.getDate()));
      setCursor(new Date(d.getFullYear(), d.getMonth(), 1));
    } else {
      setCursor(new Date(year, month + dir, 1));
    }
  }

  function openCreate(dateStr: string) {
    setSelectedDate(dateStr);
    setDate(dateStr);
    setCreateOpen(true);
  }

  function handleAddEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Please enter an event title.");
      return;
    }
    if (!date) {
      toast.error("Please select a date.");
      return;
    }
    createCalendarEvent({
      title,
      description,
      event_date: date,
      start_time: time,
      category,
    });
    setTitle("");
    setDescription("");
    setTime("");
    setCreateOpen(false);
    toast.success("Event added to calendar");
  }

  function getDotClass(cat: CalendarCategory | "holiday") {
    if (cat === "holiday") return "bg-amber-600 dark:bg-amber-400";
    return CALENDAR_CATEGORY_META[cat].dot;
  }

  function getChipClass(cat: CalendarCategory | "holiday") {
    if (cat === "holiday") {
      return "bg-amber-50 text-amber-900 border border-amber-200/80 dark:bg-amber-950/35 dark:text-amber-200 dark:border-amber-900/50";
    }
    return "bg-surface-muted text-foreground border border-transparent hover:border-border-strong";
  }

  const dayItems = visibleItems.filter((i) => i.date === selectedDate);

  // Upcoming agenda items grouped by date (for the current month)
  const agendaGroups = useMemo(() => {
    const map = new Map<string, UnifiedCalendarItem[]>();
    for (const item of monthItems) {
      const list = map.get(item.date) ?? [];
      list.push(item);
      map.set(item.date, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [monthItems]);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[248px_minmax(0,1fr)]">
      {/* Left Calendar Rail */}
      <aside className="space-y-4">
        <Button
          variant="default"
          size="default"
          onClick={() => openCreate(selectedDate)}
          className="w-full justify-center"
        >
          <Plus className="h-4 w-4" />
          New Event
        </Button>

        {/* Mini Month Picker */}
        <div className="rounded-lg border border-border bg-surface p-3.5">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground">
              {new Intl.DateTimeFormat("en-US", {
                month: "short",
                year: "numeric",
              }).format(cursor)}
            </span>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setCursor(new Date(year, month - 1, 1))}
                className="rounded p-1 text-muted-foreground hover:bg-surface-muted hover:text-foreground cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCursor(new Date(year, month + 1, 1))}
                className="rounded p-1 text-muted-foreground hover:bg-surface-muted hover:text-foreground cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-y-1 text-center text-[10px] font-medium text-muted-foreground">
            {WEEKDAYS_SHORT.map((d, i) => (
              <span key={`${d}-${i}`}>{d}</span>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-y-0.5 text-center">
            {Array.from({ length: firstDay }).map((_, idx) => (
              <span key={`mp-${idx}`} className="h-7" />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
              const iso = toIsoDate(year, month, day);
              const hasEvent = visibleItems.some((it) => it.date === iso);
              const isToday = iso === todayStr;
              const isSel = iso === selectedDate;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedDate(iso)}
                  className={cn(
                    "relative mx-auto flex h-7 w-7 flex-col items-center justify-center rounded-md text-[11px] tabular-nums transition-colors cursor-pointer",
                    isToday
                      ? "bg-primary font-semibold text-primary-foreground"
                      : isSel
                        ? "bg-surface-muted font-medium text-foreground ring-1 ring-border-strong"
                        : "text-foreground hover:bg-surface-muted"
                  )}
                >
                  {day}
                  {hasEvent && !isToday && (
                    <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-accent" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Public Holidays Source */}
        <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Globe className="h-3.5 w-3.5 text-muted-foreground" />
              Public Holidays
            </span>
            {loadingHolidays && (
              <RefreshCw className="h-3 w-3 animate-spin text-muted-foreground" />
            )}
          </div>

          <label className="flex items-center justify-between text-xs text-foreground cursor-pointer">
            <span>Show holidays</span>
            <input
              type="checkbox"
              checked={showHolidays}
              onChange={(e) => setShowHolidays(e.target.checked)}
              className="accent-accent"
            />
          </label>

          <select
            value={country}
            onChange={(e) => handleCountryChange(e.target.value)}
            aria-label="Holiday country"
            className="h-8 w-full rounded-md border border-border bg-surface px-2 text-xs text-foreground"
          >
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>

          <p className="text-[11px] leading-snug text-muted-foreground">
            {holidaySource === "google_calendar"
              ? "Synced via Google Calendar API v3."
              : holidaySource === "google_calendar_ics"
                ? `Live Google Calendar ${country} holiday feed.`
                : holidaySource === "nager_date"
                  ? "Synced via Nager.Date public API."
                  : "Fetching official holiday calendar..."}
          </p>
        </div>

        {/* Layer Filters */}
        <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2">
          <p className="text-xs font-semibold text-foreground">Layers</p>
          <div className="space-y-1.5">
            {[
              { id: "holiday", label: "Public Holidays", dot: "bg-amber-600 dark:bg-amber-400" },
              ...Object.entries(CALENDAR_CATEGORY_META).map(([k, v]) => ({
                id: k,
                label: v.label,
                dot: v.dot,
              })),
            ].map((layer) => {
              const hidden = Boolean(hiddenLayers[layer.id]);
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => toggleLayer(layer.id)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md px-1.5 py-1 text-xs transition-opacity cursor-pointer hover:bg-surface-muted/70",
                    hidden && "opacity-45"
                  )}
                >
                  <span className="flex items-center gap-2 text-foreground">
                    <span className={cn("h-2 w-2 rounded-full", layer.dot)} />
                    {layer.label}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {hidden ? "Off" : "On"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Main Calendar Canvas */}
      <div className="min-w-0 space-y-4">
        {/* Top Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setCursor(new Date());
                setSelectedDate(todayStr);
              }}
            >
              Today
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => stepPeriod(-1)}
              aria-label={`Previous ${view === "week" ? "week" : view === "day" ? "day" : "month"}`}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => stepPeriod(1)}
              aria-label={`Next ${view === "week" ? "week" : view === "day" ? "day" : "month"}`}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex rounded-md border border-border bg-surface p-0.5">
            {(["month", "week", "day", "agenda"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={cn(
                  "rounded-[5px] px-2.5 py-1 text-xs font-medium capitalize transition-colors cursor-pointer",
                  view === v
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        {/* Google Calendar-style seasonal month banner */}
        <MonthHeaderStrip
          monthIndex={month}
          monthLabel={monthLabel}
          holidayCount={monthHolidayCount}
          eventCount={monthEventCount}
        />

        {/* MONTH VIEW */}
        {view === "month" && (
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <div className="grid grid-cols-7 border-b border-border bg-surface-muted/40 text-center text-[11px] font-medium text-muted-foreground">
              {orderedWeekdays.map((d) => (
                <div key={d} className="py-2">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {Array.from({ length: firstDay }).map((_, idx) => (
                <div
                  key={`pad-${idx}`}
                  className="min-h-[104px] border-b border-r border-border bg-surface-muted/20"
                />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
                const iso = toIsoDate(year, month, day);
                const items = visibleItems.filter((it) => it.date === iso);
                const isToday = iso === todayStr;
                const isSelected = iso === selectedDate;
                const dayOfWeek = new Date(year, month, day).getDay();
                const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

                return (
                  <div
                    key={iso}
                    onClick={() => openCreate(iso)}
                    className={cn(
                      "flex min-h-[104px] flex-col border-b border-r border-border p-1.5 transition-colors hover:bg-surface-muted/40 cursor-pointer",
                      isWeekend && "bg-surface-muted/15",
                      isSelected && "ring-1 ring-inset ring-border-strong"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          "inline-flex h-6 w-6 items-center justify-center rounded-md text-xs tabular-nums",
                          isToday
                            ? "bg-primary font-semibold text-primary-foreground"
                            : "font-medium text-foreground"
                        )}
                      >
                        {day}
                      </span>
                    </div>

                    <div className="mt-1 space-y-1">
                      {items.slice(0, 3).map((it) => (
                        <button
                          key={it.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDetailItem(it);
                          }}
                          className={cn(
                            "flex w-full items-center gap-1.5 rounded-[4px] px-1.5 py-0.5 text-left text-[10.5px] font-medium transition-colors cursor-pointer",
                            getChipClass(it.category)
                          )}
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 shrink-0 rounded-full",
                              getDotClass(it.category)
                            )}
                          />
                          <span className="truncate">{it.title}</span>
                        </button>
                      ))}
                      {items.length > 3 && (
                        <span className="block px-1 text-[10px] font-medium text-muted-foreground">
                          +{items.length - 3} more
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* WEEK VIEW */}
        {view === "week" && (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-7">
            {weekDays.map((iso, idx) => {
              const items = visibleItems.filter((it) => it.date === iso);
              return (
                <div
                  key={iso}
                  className="min-h-[220px] rounded-lg border border-border bg-surface p-2.5 space-y-2"
                >
                  <button
                    type="button"
                    onClick={() => openCreate(iso)}
                    className="flex w-full items-center justify-between border-b border-border pb-2 text-xs font-medium text-foreground cursor-pointer"
                  >
                    <span className="text-muted-foreground">{WEEKDAYS[idx]}</span>
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 tabular-nums",
                        iso === todayStr && "bg-primary text-primary-foreground font-semibold"
                      )}
                    >
                      {formatShortDate(iso)}
                    </span>
                  </button>
                  <div className="space-y-1.5">
                    {items.length === 0 ? (
                      <p className="py-2 text-[11px] text-muted-foreground">No events</p>
                    ) : (
                      items.map((it) => (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() => setDetailItem(it)}
                          className={cn(
                            "flex w-full items-center gap-1.5 rounded-[5px] px-2 py-1 text-left text-[11px] font-medium cursor-pointer",
                            getChipClass(it.category)
                          )}
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 shrink-0 rounded-full",
                              getDotClass(it.category)
                            )}
                          />
                          <span className="truncate">{it.title}</span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* DAY VIEW */}
        {view === "day" && (
          <div className="rounded-lg border border-border bg-surface">
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <h3 className="text-sm font-semibold text-foreground">
                {formatShortDate(selectedDate)}
              </h3>
              <Button size="sm" variant="outline" onClick={() => openCreate(selectedDate)}>
                <Plus className="h-3.5 w-3.5" />
                Add event
              </Button>
            </div>
            {dayItems.length === 0 ? (
              <p className="px-5 py-12 text-center text-xs text-muted-foreground">
                Nothing scheduled for this day.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                {dayItems.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => setDetailItem(it)}
                    className="overflow-hidden rounded-lg border border-border bg-surface text-left transition-colors hover:border-border-strong cursor-pointer"
                  >
                    <EventBannerArt kind={it.category as BannerKind} className="h-20 w-full" />
                    <div className="p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-foreground">
                          {it.title}
                        </span>
                        <Badge>{it.sourceLabel}</Badge>
                      </div>
                      {it.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                          {it.description}
                        </p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* AGENDA VIEW (with Google Calendar-style illustrated planned event cards) */}
        {view === "agenda" && (
          <div className="space-y-4">
            {agendaGroups.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border px-6 py-12 text-center text-xs text-muted-foreground">
                No scheduled events or holidays in {monthLabel}.
              </div>
            ) : (
              agendaGroups.map(([iso, items]) => (
                <div
                  key={iso}
                  className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-[96px_minmax(0,1fr)]"
                >
                  <div>
                    <p
                      className={cn(
                        "text-sm font-semibold tabular-nums",
                        iso === todayStr ? "text-accent" : "text-foreground"
                      )}
                    >
                      {formatShortDate(iso)}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(
                        new Date(`${iso}T00:00:00`)
                      )}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {items.map((it) => (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => setDetailItem(it)}
                        className="overflow-hidden rounded-lg border border-border bg-surface text-left transition-colors hover:border-border-strong cursor-pointer"
                      >
                        <EventBannerArt
                          kind={it.category as BannerKind}
                          className="h-14 w-full"
                        />
                        <div className="px-3.5 py-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-[13px] font-semibold text-foreground">
                              {it.title}
                            </span>
                            {it.time && (
                              <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                                {formatTimeDisplay(it.time, settings.timeFormat)}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                            {it.sourceLabel}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Event Detail Modal with custom SVG Banner */}
      {detailItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailItem(null);
          }}
        >
          <div className="w-full max-w-md overflow-hidden rounded-lg border border-border bg-surface-elevated shadow-[var(--shadow-popover)]">
            <div className="relative">
              <EventBannerArt
                kind={detailItem.category as BannerKind}
                className="h-28 w-full"
              />
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface text-foreground hover:bg-surface-muted cursor-pointer"
                aria-label="Close event details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-5">
              <div>
                <Badge variant={detailItem.source === "holiday" ? "warning" : "default"}>
                  {detailItem.sourceLabel}
                </Badge>
                <h3 className="mt-2 text-lg font-semibold tracking-[-0.01em] text-foreground">
                  {detailItem.title}
                </h3>
                <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                  {new Intl.DateTimeFormat("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  }).format(new Date(`${detailItem.date}T00:00:00`))}
                  {detailItem.time
                    ? ` · ${formatTimeDisplay(detailItem.time, settings.timeFormat)}`
                    : " · All day"}
                </p>
              </div>

              {detailItem.description && (
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  {detailItem.description}
                </p>
              )}

              {(detailItem.href ||
                (detailItem.externalUrl &&
                  safeExternalUrl(detailItem.externalUrl)) ||
                detailItem.source === "event") && (
                <div className="flex items-center justify-between border-t border-border pt-3">
                  <div className="flex items-center gap-2">
                    {detailItem.href && (
                      <Link href={detailItem.href} onClick={() => setDetailItem(null)}>
                        <Button size="sm" variant="outline">
                          Open in app
                        </Button>
                      </Link>
                    )}
                    {detailItem.externalUrl &&
                      safeExternalUrl(detailItem.externalUrl) && (
                        <a
                          href={safeExternalUrl(detailItem.externalUrl)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                        >
                          Google Calendar
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                  </div>

                  {detailItem.source === "event" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-danger hover:bg-danger-soft hover:text-danger"
                      onClick={() => {
                        softDeleteCalendarEvent(detailItem.id);
                        setDetailItem(null);
                        notifySuccess("Event moved to Trash");
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick Create Event Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreateOpen(false);
          }}
        >
          <form
            onSubmit={handleAddEvent}
            className="w-full max-w-md space-y-3 rounded-lg border border-border bg-surface-elevated p-5 shadow-[var(--shadow-popover)]"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">
                New Calendar Event
              </h3>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setCreateOpen(false)}
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <Input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Event title..."
            />
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description..."
              rows={2}
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
              <Input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CalendarCategory)}
              className="h-9 w-full rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
            >
              {Object.entries(CALENDAR_CATEGORY_META).map(([k, meta]) => (
                <option key={k} value={k}>
                  {meta.label}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="default" disabled={!title.trim()}>
                Save Event
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
