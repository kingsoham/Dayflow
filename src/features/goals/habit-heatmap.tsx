"use client";

import { useMemo, useState } from "react";
import type { HabitLogRecord } from "@/lib/storage/types";
import { useAppSettings } from "@/lib/storage/settings-store";
import { cn } from "@/lib/utils";
import { buildHeatmapWeeks, type HeatmapCell } from "./goal-metrics";

const LEVEL_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "bg-surface-muted/80 border-border/60",
  1: "bg-accent/25 border-accent/20",
  2: "bg-accent/45 border-accent/30",
  3: "bg-accent/70 border-accent/40",
  4: "bg-accent border-accent",
};

const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

export function HabitHeatmap({
  habitIds,
  logs,
  weekCount = 52,
  title = "Yearly Consistency",
  subtitle,
}: {
  habitIds: string[];
  logs: HabitLogRecord[];
  weekCount?: number;
  title?: string;
  subtitle?: string;
}) {
  const settings = useAppSettings();
  const [hovered, setHovered] = useState<HeatmapCell | null>(null);
  const weekLabels =
    settings.weekStartsOn === "monday"
      ? [...DAY_LABELS.slice(1), DAY_LABELS[0]]
      : DAY_LABELS;

  const weeks = useMemo(
    () => buildHeatmapWeeks(habitIds, logs, weekCount, new Date(), settings.weekStartsOn),
    [habitIds, logs, weekCount, settings.weekStartsOn]
  );

  const activeDays = useMemo(() => {
    let count = 0;
    for (const w of weeks) {
      for (const c of w.cells) {
        if (!c.isFuture && c.completedCount > 0) count += 1;
      }
    }
    return count;
  }, [weeks]);

  return (
    <div className="rounded-lg border border-border bg-surface p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[13px] font-semibold text-foreground">{title}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {hovered && !hovered.isFuture
              ? `${hovered.label}: ${hovered.completedCount} of ${hovered.totalHabits} ${
                  hovered.totalHabits === 1 ? "habit" : "habits"
                } completed`
              : (subtitle ??
                `${activeDays} active ${activeDays === 1 ? "day" : "days"} in the past ${weekCount} weeks`)}
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <span>Less</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              className={cn(
                "h-2.5 w-2.5 rounded-[3px] border",
                LEVEL_CLASSES[lvl]
              )}
              aria-hidden="true"
            />
          ))}
          <span>More</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex min-w-max flex-col gap-[3px]">
          {/* Month markers */}
          <div className="flex gap-[3px] pl-5">
            {weeks.map((week) => (
              <span
                key={week.weekStartIso}
                className="w-3 text-[10px] font-medium text-muted-foreground whitespace-nowrap"
              >
                {week.monthLabel ?? ""}
              </span>
            ))}
          </div>

          <div className="flex gap-[3px]">
            {/* Weekday axis */}
            <div className="flex w-4 flex-col gap-[3px] pr-0.5 text-right text-[9px] font-medium leading-[12px] text-muted-foreground">
              {weekLabels.map((d, i) => (
                <span key={`${d}-${i}`} className="h-3">
                  {i === 1 || i === 3 || i === 5 ? d : ""}
                </span>
              ))}
            </div>

            {/* Week columns */}
            {weeks.map((week) => (
              <div key={week.weekStartIso} className="flex flex-col gap-[3px]">
                {week.cells.map((cell) => {
                  const ariaText = cell.isFuture
                    ? `${cell.label}: upcoming`
                    : `${cell.label}: ${cell.completedCount} of ${cell.totalHabits} completed`;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      disabled={cell.isFuture}
                      onMouseEnter={() => setHovered(cell)}
                      onMouseLeave={() => setHovered(null)}
                      onFocus={() => setHovered(cell)}
                      onBlur={() => setHovered(null)}
                      aria-label={ariaText}
                      title={ariaText}
                      className={cn(
                        "h-3 w-3 rounded-[2.5px] border transition-colors",
                        cell.isFuture
                          ? "cursor-default border-transparent bg-transparent"
                          : cn(
                              LEVEL_CLASSES[cell.level],
                              "cursor-pointer hover:ring-1 hover:ring-border-strong focus-visible:ring-1 focus-visible:ring-border-strong"
                            )
                      )}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
