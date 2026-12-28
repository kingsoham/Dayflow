import type { GoalRecord, HabitLogRecord } from "@/lib/storage/types";
import { toLocalIsoDate } from "@/lib/utils";

export function getDoneDateSet(
  habitId: string,
  logs: HabitLogRecord[]
): Set<string> {
  return new Set(
    logs
      .filter((l) => l.habit_id === habitId && l.completed)
      .map((l) => l.log_date)
  );
}

/**
 * Longest consecutive day streak ever recorded for a single habit.
 */
export function calculateBestStreak(
  habitId: string,
  logs: HabitLogRecord[]
): number {
  const sorted = Array.from(getDoneDateSet(habitId, logs)).sort();
  if (sorted.length === 0) return 0;

  let best = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = new Date(`${sorted[i - 1]}T00:00:00`);
    const curr = new Date(`${sorted[i]}T00:00:00`);
    const diffDays = Math.round(
      (curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (diffDays === 1) {
      run += 1;
      if (run > best) best = run;
    } else if (diffDays > 1) {
      run = 1;
    }
  }
  return best;
}

/**
 * Count how many days in the given ISO list are completed for a habit.
 */
export function countCompletedOnDates(
  habitId: string,
  logs: HabitLogRecord[],
  isoDates: string[]
): number {
  const done = getDoneDateSet(habitId, logs);
  let count = 0;
  for (const iso of isoDates) {
    if (done.has(iso)) count += 1;
  }
  return count;
}

export interface HeatmapCell {
  iso: string;
  label: string;
  completedCount: number;
  totalHabits: number;
  level: 0 | 1 | 2 | 3 | 4;
  isFuture: boolean;
}

export interface HeatmapWeek {
  weekStartIso: string;
  monthLabel: string | null;
  cells: HeatmapCell[];
}

/**
 * Build a column-major N-week heatmap ending with the current week (Sun–Sat).
 */
export function buildHeatmapWeeks(
  habitIds: string[],
  logs: HabitLogRecord[],
  weekCount: number = 12,
  referenceDate: Date = new Date(),
  weekStartsOn: "sunday" | "monday" = "sunday"
): HeatmapWeek[] {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const todayIso = toLocalIsoDate(today);
  const activeSet = new Set(habitIds);
  const totalHabits = habitIds.length;

  const countsByDate = new Map<string, number>();
  for (const log of logs) {
    if (!log.completed || !activeSet.has(log.habit_id)) continue;
    countsByDate.set(log.log_date, (countsByDate.get(log.log_date) ?? 0) + 1);
  }

  // Align end to end of current week (Sat for Sun-start, Sun for Mon-start).
  const end = new Date(today);
  const dayIdx = weekStartsOn === "monday" ? (today.getDay() + 6) % 7 : today.getDay();
  end.setDate(today.getDate() + (6 - dayIdx));

  const start = new Date(end);
  start.setDate(end.getDate() - weekCount * 7 + 1);

  const monthFmt = new Intl.DateTimeFormat("en-US", { month: "short" });
  const dayFmt = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  const weeks: HeatmapWeek[] = [];
  let lastLabelWeek = -4;

  for (let w = 0; w < weekCount; w += 1) {
    const cells: HeatmapCell[] = [];
    let monthLabel: string | null = null;
    const weekStart = new Date(start);
    weekStart.setDate(start.getDate() + w * 7);

    for (let d = 0; d < 7; d += 1) {
      const cellDate = new Date(weekStart);
      cellDate.setDate(weekStart.getDate() + d);
      const iso = toLocalIsoDate(cellDate);
      const isFuture = iso > todayIso;
      const completedCount = isFuture ? 0 : (countsByDate.get(iso) ?? 0);

      if (cellDate.getDate() === 1 && w - lastLabelWeek >= 3) {
        monthLabel = monthFmt.format(cellDate);
        lastLabelWeek = w;
      } else if (w === 0 && d === 0 && cellDate.getDate() <= 10) {
        monthLabel = monthFmt.format(cellDate);
        lastLabelWeek = w;
      }

      let level: 0 | 1 | 2 | 3 | 4 = 0;
      if (completedCount > 0 && totalHabits > 0) {
        const ratio = completedCount / totalHabits;
        if (ratio >= 0.99) level = 4;
        else if (ratio >= 0.66) level = 3;
        else if (ratio >= 0.34) level = 2;
        else level = 1;
      }

      cells.push({
        iso,
        label: dayFmt.format(cellDate),
        completedCount,
        totalHabits,
        level,
        isFuture,
      });
    }

    weeks.push({
      weekStartIso: toLocalIsoDate(weekStart),
      monthLabel,
      cells,
    });
  }

  return weeks;
}

export function formatGoalPeriod(goal: GoalRecord, todayIso: string): string {
  if (goal.scope === "daily") {
    return goal.period_start === todayIso ? "Today" : goal.period_start;
  }
  const fmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  });
  const start = fmt.format(new Date(`${goal.period_start}T00:00:00`));
  const end = fmt.format(new Date(`${goal.period_end}T00:00:00`));
  return `${start} – ${end}`;
}
