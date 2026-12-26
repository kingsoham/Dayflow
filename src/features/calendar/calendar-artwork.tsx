"use client";

import type { CalendarCategory } from "@/lib/storage/types";

export type BannerKind = CalendarCategory | "holiday";

/**
 * Original, restrained geometric SVG banners inspired by Google Calendar's
 * monthly and planned-event visual headers. Adapts cleanly to Light & Dark themes.
 */
export function EventBannerArt({
  kind,
  className = "h-24 w-full",
}: {
  kind: BannerKind;
  className?: string;
}) {
  if (kind === "holiday") {
    return (
      <svg
        viewBox="0 0 400 100"
        className={className}
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <rect width="400" height="100" className="fill-stone-100 dark:fill-[#1d1c19]" />
        <circle cx="325" cy="28" r="46" className="fill-amber-200/45 dark:fill-amber-500/12" />
        <path
          d="M0 78 Q90 48 180 74 T400 62 L400 100 L0 100 Z"
          className="fill-stone-200/70 dark:fill-[#262420]"
        />
        <g className="stroke-amber-700/40 dark:stroke-amber-400/40" strokeWidth="1.5" fill="none">
          <line x1="60" y1="0" x2="60" y2="28" />
          <circle cx="60" cy="36" r="8" />
          <line x1="94" y1="0" x2="94" y2="42" />
          <rect x="88" y="42" width="12" height="14" rx="4" />
        </g>
        <path
          d="M270 76 L284 44 L298 76 Z"
          className="fill-teal-700/20 dark:fill-teal-400/15"
        />
        <path
          d="M294 76 L316 32 L338 76 Z"
          className="fill-teal-700/30 dark:fill-teal-400/20"
        />
      </svg>
    );
  }

  if (kind === "exam" || kind === "study") {
    return (
      <svg
        viewBox="0 0 400 100"
        className={className}
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <rect width="400" height="100" className="fill-zinc-100 dark:fill-[#1b1b1e]" />
        <g className="stroke-zinc-300/70 dark:stroke-zinc-700/40" strokeWidth="1">
          <line x1="0" y1="25" x2="400" y2="25" />
          <line x1="0" y1="50" x2="400" y2="50" />
          <line x1="0" y1="75" x2="400" y2="75" />
        </g>
        <rect x="260" y="22" width="60" height="58" rx="4" className="fill-zinc-200 dark:fill-zinc-800" />
        <rect x="326" y="22" width="52" height="58" rx="4" className="fill-teal-700/18 dark:fill-teal-400/15" />
        <line x1="274" y1="38" x2="306" y2="38" className="stroke-zinc-400 dark:stroke-zinc-500" strokeWidth="2" strokeLinecap="round" />
        <line x1="274" y1="50" x2="298" y2="50" className="stroke-zinc-400/70 dark:stroke-zinc-600" strokeWidth="2" strokeLinecap="round" />
        <circle cx="352" cy="51" r="10" className="fill-teal-700/25 dark:fill-teal-400/25" />
      </svg>
    );
  }

  if (kind === "deadline" || kind === "milestone") {
    return (
      <svg
        viewBox="0 0 400 100"
        className={className}
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <rect width="400" height="100" className="fill-neutral-100 dark:fill-[#1b1a1b]" />
        <path
          d="M0 82 L120 46 L230 70 L320 30 L400 58 L400 100 L0 100 Z"
          className="fill-neutral-200/80 dark:fill-neutral-800/70"
        />
        <line x1="320" y1="12" x2="320" y2="62" className="stroke-red-700/50 dark:stroke-red-400/50" strokeWidth="2" />
        <path d="M320 14 L348 22 L320 30 Z" className="fill-red-700/35 dark:fill-red-400/35" />
        <circle cx="80" cy="30" r="14" className="fill-neutral-300/60 dark:fill-neutral-700/50" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 400 100"
      className={className}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width="400" height="100" className="fill-neutral-100 dark:fill-[#1a1b1c]" />
      <circle cx="315" cy="52" r="42" className="fill-teal-700/12 dark:fill-teal-400/10" />
      <circle cx="348" cy="36" r="24" className="fill-zinc-300/50 dark:fill-zinc-700/40" />
      <path
        d="M0 72 Q120 50 240 68 T400 58 L400 100 L0 100 Z"
        className="fill-zinc-200/65 dark:fill-zinc-800/60"
      />
    </svg>
  );
}

const MONTH_THEMES = [
  { season: "Winter", accent: "fill-zinc-300/60 dark:fill-zinc-700/50" },
  { season: "Late Winter", accent: "fill-stone-300/60 dark:fill-stone-700/50" },
  { season: "Early Spring", accent: "fill-teal-700/18 dark:fill-teal-400/15" },
  { season: "Spring", accent: "fill-teal-700/20 dark:fill-teal-400/15" },
  { season: "Late Spring", accent: "fill-amber-600/15 dark:fill-amber-400/12" },
  { season: "Summer", accent: "fill-amber-600/18 dark:fill-amber-400/15" },
  { season: "Mid Summer", accent: "fill-stone-400/25 dark:fill-stone-600/30" },
  { season: "Monsoon", accent: "fill-zinc-400/25 dark:fill-zinc-600/30" },
  { season: "Early Autumn", accent: "fill-amber-700/15 dark:fill-amber-400/12" },
  { season: "Autumn", accent: "fill-stone-400/30 dark:fill-stone-600/30" },
  { season: "Late Autumn", accent: "fill-neutral-400/25 dark:fill-neutral-700/35" },
  { season: "Year End", accent: "fill-teal-700/18 dark:fill-teal-400/15" },
];

/**
 * Subtle right-aligned seasonal geometric motif for the Calendar month header bar.
 */
export function MonthHeaderStrip({
  monthIndex,
  monthLabel,
  holidayCount,
  eventCount,
}: {
  monthIndex: number;
  monthLabel: string;
  holidayCount: number;
  eventCount: number;
}) {
  const theme = MONTH_THEMES[monthIndex % 12];
  return (
    <div className="relative flex items-center justify-between overflow-hidden rounded-lg border border-border bg-surface px-5 py-4">
      <div className="relative z-10">
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
          {theme.season}
        </p>
        <h2 className="mt-0.5 text-xl font-semibold tracking-[-0.02em] text-foreground">
          {monthLabel}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {eventCount} scheduled {eventCount === 1 ? "item" : "items"} ·{" "}
          {holidayCount} public {holidayCount === 1 ? "holiday" : "holidays"}
        </p>
      </div>

      <svg
        viewBox="0 0 260 88"
        className="pointer-events-none hidden h-20 w-56 shrink-0 sm:block"
        aria-hidden="true"
      >
        <circle cx="204" cy="40" r="34" className={theme.accent} />
        <path
          d="M24 88 Q90 36 154 68 T260 44 L260 88 Z"
          className="fill-surface-muted"
        />
        <path
          d="M84 88 Q152 46 218 70 T260 56 L260 88 Z"
          className={theme.accent}
        />
        <circle cx="136" cy="24" r="6" className="fill-border-strong" />
      </svg>
    </div>
  );
}
