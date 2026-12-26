import { describe, expect, it } from "vitest";
import {
  buildHeatmapWeeks,
  calculateBestStreak,
  countCompletedOnDates,
} from "@/features/goals/goal-metrics";
import type { HabitLogRecord } from "@/lib/storage/types";

const sampleLogs: HabitLogRecord[] = [
  { id: "1", habit_id: "h1", log_date: "2026-12-10", completed: true },
  { id: "2", habit_id: "h1", log_date: "2026-12-11", completed: true },
  { id: "3", habit_id: "h1", log_date: "2026-12-12", completed: true },
  { id: "4", habit_id: "h1", log_date: "2026-12-14", completed: true },
  { id: "5", habit_id: "h1", log_date: "2026-12-15", completed: false },
  { id: "6", habit_id: "h1", log_date: "2026-12-25", completed: true },
  { id: "7", habit_id: "h1", log_date: "2026-12-26", completed: true },
  { id: "8", habit_id: "h2", log_date: "2026-12-26", completed: true },
];

describe("goal-metrics", () => {
  it("calculates longest consecutive streak accurately", () => {
    expect(calculateBestStreak("h1", sampleLogs)).toBe(3);
    expect(calculateBestStreak("h2", sampleLogs)).toBe(1);
    expect(calculateBestStreak("missing", sampleLogs)).toBe(0);
  });

  it("counts completed logs within a date list", () => {
    expect(
      countCompletedOnDates("h1", sampleLogs, [
        "2026-12-10",
        "2026-12-12",
        "2026-12-15",
        "2026-12-26",
      ])
    ).toBe(3);
  });

  it("builds N-week heatmap columns with accurate intensity levels", () => {
    const ref = new Date(2026, 11, 26); // Sat Dec 26, 2026
    const weeks = buildHeatmapWeeks(["h1", "h2"], sampleLogs, 4, ref);
    expect(weeks).toHaveLength(4);
    expect(weeks[3].cells).toHaveLength(7);

    const todayCell = weeks[3].cells.find((c) => c.iso === "2026-12-26");
    expect(todayCell?.completedCount).toBe(2);
    expect(todayCell?.level).toBe(4);

    const dec25 = weeks[3].cells.find((c) => c.iso === "2026-12-25");
    expect(dec25?.completedCount).toBe(1);
    expect(dec25?.level).toBe(2);
  });

  it("renders sequential month labels without skipping January in 52-week view", () => {
    const ref = new Date(2026, 11, 26);
    const weeks = buildHeatmapWeeks(["h1"], sampleLogs, 52, ref);
    const labels = weeks.map((w) => w.monthLabel).filter(Boolean);
    expect(labels).toEqual([
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ]);
  });
});
