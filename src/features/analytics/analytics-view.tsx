"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  ArrowRight,
  BookOpen,
  Flame,
  Rocket,
  Target,
} from "lucide-react";
import {
  calculateHabitStreak,
  calculateProjectProgress,
  calculateStudyProgress,
} from "@/lib/storage/local-store";
import { useLocalDb } from "@/lib/storage/use-local-db";
import { cn, toLocalIsoDate } from "@/lib/utils";
import { ProgressBar } from "@/components/shared/progress-bar";
import { EmptyState } from "@/components/shared/empty-state";
import { countCompletedOnDates } from "@/features/goals/goal-metrics";

const TOOLTIP_STYLE = {
  backgroundColor: "var(--surface-elevated)",
  borderColor: "var(--border)",
  borderRadius: "8px",
  fontSize: "12px",
  color: "var(--foreground)",
  boxShadow: "var(--shadow-popover)",
};

export function AnalyticsView() {
  const db = useLocalDb();
  const [range, setRange] = useState<7 | 30 | 90>(7);

  const today = useMemo(() => toLocalIsoDate(), []);

  const activeTasks = useMemo(
    () => db.tasks.filter((t) => !t.deleted_at),
    [db.tasks]
  );
  const activeProjects = useMemo(
    () => db.projects.filter((p) => !p.deleted_at),
    [db.projects]
  );
  const activeSubjects = useMemo(
    () => db.subjects.filter((s) => !s.deleted_at),
    [db.subjects]
  );
  const activeSubjectIds = useMemo(
    () => new Set(activeSubjects.map((s) => s.id)),
    [activeSubjects]
  );
  const activeChapterIds = useMemo(
    () =>
      new Set(
        db.chapters
          .filter((c) => !c.deleted_at && activeSubjectIds.has(c.subject_id))
          .map((c) => c.id)
      ),
    [db.chapters, activeSubjectIds]
  );
  const activeTopics = useMemo(
    () =>
      db.study_topics.filter(
        (t) => !t.deleted_at && activeChapterIds.has(t.chapter_id)
      ),
    [db.study_topics, activeChapterIds]
  );

  const completedTasks = useMemo(
    () => activeTasks.filter((t) => t.status === "completed"),
    [activeTasks]
  );

  const overdueCount = useMemo(
    () =>
      activeTasks.filter(
        (t) => t.status !== "completed" && Boolean(t.due_date && t.due_date < today)
      ).length,
    [activeTasks, today]
  );

  const rangeDates = useMemo(() => {
    const out: Array<{ label: string; iso: string }> = [];
    for (let i = range - 1; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = toLocalIsoDate(d);
      const label =
        range === 7
          ? new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(d)
          : new Intl.DateTimeFormat("en-US", {
              month: "short",
              day: "numeric",
            }).format(d);
      out.push({ label, iso });
    }
    return out;
  }, [range]);

  const rangeIsoSet = useMemo(
    () => new Set(rangeDates.map((d) => d.iso)),
    [rangeDates]
  );

  const rangeIsos = useMemo(() => rangeDates.map((d) => d.iso), [rangeDates]);

  const completionChartData = useMemo(() => {
    return rangeDates.map(({ label, iso }) => ({
      label,
      iso,
      completed: completedTasks.filter(
        (t) => t.completed_at && toLocalIsoDate(new Date(t.completed_at)) === iso
      ).length,
      studyMin: db.study_sessions
        .filter((s) => toLocalIsoDate(new Date(s.created_at)) === iso)
        .reduce((acc, s) => acc + s.duration_minutes, 0),
    }));
  }, [rangeDates, completedTasks, db.study_sessions]);

  const tasksInRange = useMemo(
    () => completionChartData.reduce((acc, d) => acc + d.completed, 0),
    [completionChartData]
  );

  const studyMinInRange = useMemo(
    () => completionChartData.reduce((acc, d) => acc + d.studyMin, 0),
    [completionChartData]
  );

  const sessionsInRange = useMemo(
    () =>
      db.study_sessions.filter((s) =>
        rangeIsoSet.has(toLocalIsoDate(new Date(s.created_at)))
      ).length,
    [db.study_sessions, rangeIsoSet]
  );

  const habitStats = useMemo(() => {
    const activeHabits = db.habits.filter((h) => !h.is_archived);
    if (activeHabits.length === 0) {
      return { rate: null as number | null, bestActiveStreak: 0, totalDone: 0 };
    }
    let totalTarget = 0;
    let totalDone = 0;
    let bestActiveStreak = 0;

    for (const h of activeHabits) {
      // Only count days since the habit was created so brand-new habits aren't penalized.
      const createdDate = h.created_at ? new Date(h.created_at) : null;
      const createdIso =
        createdDate && !Number.isNaN(createdDate.getTime())
          ? toLocalIsoDate(createdDate)
          : "";
      const activeDays = createdIso
        ? Math.max(1, rangeIsos.filter((iso) => iso >= createdIso).length)
        : range;
      totalTarget += Math.max(
        1,
        Math.round((h.target_per_week || 7) * (activeDays / 7))
      );
      totalDone += countCompletedOnDates(h.id, db.habit_logs, rangeIsos);
      const streak = calculateHabitStreak(h.id, db.habit_logs);
      if (streak > bestActiveStreak) bestActiveStreak = streak;
    }

    const rate =
      totalTarget > 0
        ? Math.min(100, Math.round((totalDone / totalTarget) * 100))
        : 0;
    return { rate, bestActiveStreak, totalDone };
  }, [db.habits, db.habit_logs, range, rangeIsos]);

  const statusBreakdown = useMemo(() => {
    const counts = {
      not_started: 0,
      in_progress: 0,
      pending: 0,
      completed: 0,
    };
    for (const t of activeTasks) {
      counts[t.status] += 1;
    }
    const total = activeTasks.length;
    return [
      { id: "completed", label: "Completed", count: counts.completed, bar: "bg-accent" },
      { id: "in_progress", label: "In Progress", count: counts.in_progress, bar: "bg-foreground/75" },
      { id: "pending", label: "Pending", count: counts.pending, bar: "bg-warning" },
      { id: "not_started", label: "Not Started", count: counts.not_started, bar: "bg-border-strong" },
    ].map((row) => ({
      ...row,
      pct: total > 0 ? Math.round((row.count / total) * 100) : 0,
    }));
  }, [activeTasks]);

  const subjectProgressList = useMemo(() => {
    return activeSubjects.map((s) => {
      const chIds = new Set(
        db.chapters
          .filter((c) => !c.deleted_at && c.subject_id === s.id)
          .map((c) => c.id)
      );
      const topics = activeTopics.filter((t) => chIds.has(t.chapter_id));
      const done = topics.filter((t) => t.status === "completed").length;
      const pct = calculateStudyProgress(topics);
      return { id: s.id, name: s.name, done, total: topics.length, pct };
    });
  }, [activeSubjects, db.chapters, activeTopics]);

  const projectProgressList = useMemo(() => {
    return activeProjects
      .map((p) => ({
        id: p.id,
        name: p.name,
        pct: calculateProjectProgress(p, db.tasks),
      }))
      .sort((a, b) => b.pct - a.pct);
  }, [activeProjects, db.tasks]);

  const goalsDoneCount = useMemo(
    () => db.goals.filter((g) => g.is_completed).length,
    [db.goals]
  );

  const studyDoneRate = useMemo(() => {
    if (activeTopics.length === 0) return null;
    return calculateStudyProgress(activeTopics);
  }, [activeTopics]);

  const xAxisInterval = range === 7 ? 0 : range === 30 ? 4 : 14;

  return (
    <div className="space-y-6">
      {/* Compact Subheader & Range Picker */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[13px] text-muted-foreground">
          Live metrics computed from your saved tasks, projects, studies, goals, and habits.
        </p>
        <div className="flex w-fit rounded-md border border-border bg-surface p-0.5">
          {([7, 30, 90] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={cn(
                "rounded-[5px] px-2.5 py-1 text-xs font-medium tabular-nums transition-colors cursor-pointer",
                range === r
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {r}d
            </button>
          ))}
        </div>
      </div>

      {/* Unified 4-Metric Strip */}
      <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Completed ({range}d)
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-foreground">
            {tasksInRange}
          </p>
          <p className="mt-1.5 text-[11px] tabular-nums text-muted-foreground">
            {completedTasks.length} all-time · {activeTasks.length} total
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Overdue Tasks
          </p>
          <p
            className={cn(
              "mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums",
              overdueCount > 0 ? "text-danger" : "text-foreground"
            )}
          >
            {overdueCount}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {overdueCount === 0 ? "All caught up" : "Needs attention"}
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Study Time ({range}d)
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-foreground">
            {(studyMinInRange / 60).toFixed(1)}h
          </p>
          <p className="mt-1.5 text-[11px] tabular-nums text-muted-foreground">
            {sessionsInRange} {sessionsInRange === 1 ? "session" : "sessions"} logged
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Habit Consistency ({range}d)
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-foreground">
            {habitStats.rate !== null ? `${habitStats.rate}%` : "—"}
          </p>
          <p className="mt-1.5 text-[11px] tabular-nums text-muted-foreground">
            {db.habits.length > 0
              ? `${habitStats.totalDone} check-ins · Best ${habitStats.bestActiveStreak}d`
              : "No habits tracked yet"}
          </p>
        </div>
      </div>

      {/* Primary Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-border bg-surface p-4 sm:p-5">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-[13px] font-semibold text-foreground">
                Tasks Completed
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Daily completions over the last {range} days
              </p>
            </div>
            <span className="text-xs font-medium tabular-nums text-muted-foreground">
              {tasksInRange} total
            </span>
          </div>

          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={completionChartData}
                margin={{ top: 4, right: 4, left: -24, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--border)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  interval={xAxisInterval}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--surface-muted)", opacity: 0.7 }}
                  contentStyle={TOOLTIP_STYLE}
                  itemStyle={{ color: "var(--foreground)" }}
                  labelStyle={{ color: "var(--muted-foreground)", marginBottom: 2 }}
                />
                <Bar
                  dataKey="completed"
                  name="Completed"
                  fill="var(--accent)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4 sm:p-5">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-[13px] font-semibold text-foreground">
                Study Time Logged
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Focus minutes recorded over the last {range} days
              </p>
            </div>
            <span className="text-xs font-medium tabular-nums text-muted-foreground">
              {studyMinInRange} min
            </span>
          </div>

          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={completionChartData}
                margin={{ top: 4, right: 4, left: -24, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--border)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  interval={xAxisInterval}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--surface-muted)", opacity: 0.7 }}
                  contentStyle={TOOLTIP_STYLE}
                  itemStyle={{ color: "var(--foreground)" }}
                  labelStyle={{ color: "var(--muted-foreground)", marginBottom: 2 }}
                />
                <Bar
                  dataKey="studyMin"
                  name="Minutes"
                  fill="var(--foreground)"
                  fillOpacity={0.78}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Breakdown Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Task Status Distribution */}
        <div className="rounded-lg border border-border bg-surface p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-foreground">
              Task Status
            </h2>
            <Link
              href="/tasks"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
            >
              Tasks
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {activeTasks.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No tasks created yet.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                {statusBreakdown.map(
                  (row) =>
                    row.count > 0 && (
                      <div
                        key={row.id}
                        className={cn("h-full transition-[width] duration-300", row.bar)}
                        style={{
                          width: `${(row.count / Math.max(1, activeTasks.length)) * 100}%`,
                        }}
                        title={`${row.label}: ${row.count}`}
                      />
                    )
                )}
              </div>

              <div className="space-y-2.5">
                {statusBreakdown.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="flex items-center gap-2 text-foreground">
                      <span
                        className={cn("h-2 w-2 rounded-full", row.bar)}
                        aria-hidden="true"
                      />
                      {row.label}
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {row.count} ({row.pct}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Project Completion Rates */}
        <div className="rounded-lg border border-border bg-surface p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-foreground">
              Projects
            </h2>
            <Link
              href="/projects"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
            >
              View all
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {projectProgressList.length === 0 ? (
            <EmptyState
              compact
              icon={<Rocket className="h-4 w-4" />}
              title="No projects tracked yet"
            />
          ) : (
            <div className="space-y-3">
              {projectProgressList.slice(0, 6).map((p) => (
                <div key={p.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <Link
                      href={`/projects/${p.id}`}
                      className="truncate font-medium text-foreground hover:underline"
                    >
                      {p.name}
                    </Link>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {p.pct}%
                    </span>
                  </div>
                  <ProgressBar value={p.pct} label={`${p.name} completion`} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Studies & Goals Snapshot */}
        <div className="rounded-lg border border-border bg-surface p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[13px] font-semibold text-foreground">
                Studies &amp; Goals
              </h2>
              <Link
                href="/studies"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
              >
                Studies
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {subjectProgressList.length === 0 ? (
              <div className="flex items-center gap-2 rounded-md border border-border bg-surface-muted/40 px-3 py-3 text-xs text-muted-foreground">
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                <span>No subjects added yet.</span>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Overall topic completion</span>
                  <span className="font-medium tabular-nums text-foreground">
                    {studyDoneRate !== null ? `${studyDoneRate}%` : "—"}
                  </span>
                </div>
                {subjectProgressList.slice(0, 4).map((s) => (
                  <div key={s.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-foreground">
                        {s.name}
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {s.done}/{s.total}
                      </span>
                    </div>
                    <ProgressBar value={s.pct} label={`${s.name} progress`} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
            <Link
              href="/goals"
              className="rounded-md border border-border bg-surface-muted/30 p-2.5 transition-colors hover:border-border-strong"
            >
              <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Target className="h-3 w-3" />
                Goals Done
              </span>
              <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">
                {db.goals.length > 0
                  ? `${goalsDoneCount}/${db.goals.length}`
                  : "—"}
              </p>
            </Link>
            <Link
              href="/goals"
              className="rounded-md border border-border bg-surface-muted/30 p-2.5 transition-colors hover:border-border-strong"
            >
              <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Flame className="h-3 w-3" />
                Best Streak
              </span>
              <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">
                {db.habits.length > 0
                  ? `${habitStats.bestActiveStreak}d`
                  : "—"}
              </p>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
