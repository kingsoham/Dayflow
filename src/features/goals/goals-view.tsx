"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Check,
  Flame,
  Minus,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  X,
} from "lucide-react";
import {
  calculateHabitStreak,
  createGoal,
  createHabit,
  deleteGoal,
  deleteHabit,
  normalizeGoalForCurrentPeriod,
  toggleHabitLog,
  updateGoalProgress,
} from "@/lib/storage/local-store";
import { useLocalDb } from "@/lib/storage/use-local-db";
import type { GoalScope } from "@/lib/storage/types";
import { cn, toLocalIsoDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ProgressRing } from "./progress-ring";
import { HabitHeatmap } from "./habit-heatmap";
import {
  calculateBestStreak,
  countCompletedOnDates,
  formatGoalPeriod,
  getDoneDateSet,
} from "./goal-metrics";

const UNIT_PRESETS = ["tasks", "hours", "pages", "problems", "sessions"];

type PendingDelete =
  | { kind: "goal"; id: string; title: string }
  | { kind: "habit"; id: string; title: string }
  | null;

export function GoalsView() {
  const db = useLocalDb();
  const todayIso = useMemo(() => toLocalIsoDate(), []);

  const [scopeFilter, setScopeFilter] = useState<"all" | GoalScope>("all");
  const [habitView, setHabitView] = useState<"week" | "heatmap">("week");

  // Creation modals
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);

  // Goal form
  const [goalTitle, setGoalTitle] = useState("");
  const [goalScope, setGoalScope] = useState<GoalScope>("daily");
  const [goalTarget, setGoalTarget] = useState(5);
  const [goalUnit, setGoalUnit] = useState("tasks");

  // Habit form
  const [habitTitle, setHabitTitle] = useState("");
  const [habitDescription, setHabitDescription] = useState("");
  const [habitTargetPerWeek, setHabitTargetPerWeek] = useState(7);

  const last7Days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const iso = toLocalIsoDate(d);
      return {
        iso,
        short: new Intl.DateTimeFormat("en-US", { weekday: "narrow" }).format(d),
        label: new Intl.DateTimeFormat("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
        }).format(d),
        isToday: iso === todayIso,
      };
    });
  }, [todayIso]);

  const last7Isos = useMemo(() => last7Days.map((d) => d.iso), [last7Days]);
  const activeHabits = useMemo(
    () => db.habits.filter((h) => !h.is_archived),
    [db.habits]
  );
  const normalizedGoals = useMemo(
    () => db.goals.map((g) => normalizeGoalForCurrentPeriod(g, todayIso)),
    [db.goals, todayIso]
  );
  const habitIds = useMemo(() => activeHabits.map((h) => h.id), [activeHabits]);

  // Derived real metrics (zero fabricated values)
  const metrics = useMemo(() => {
    const totalHabits = activeHabits.length;
    const completedToday = activeHabits.filter((h) =>
      db.habit_logs.some(
        (l) => l.habit_id === h.id && l.log_date === todayIso && l.completed
      )
    ).length;

    const totalGoals = normalizedGoals.length;
    const completedGoals = normalizedGoals.filter((g) => g.is_completed).length;

    let bestActiveStreak = 0;
    let totalWeeklyTarget = 0;
    let totalWeeklyDone = 0;

    for (const h of activeHabits) {
      const streak = calculateHabitStreak(h.id, db.habit_logs);
      if (streak > bestActiveStreak) bestActiveStreak = streak;
      totalWeeklyTarget += Math.max(1, h.target_per_week || 7);
      totalWeeklyDone += countCompletedOnDates(h.id, db.habit_logs, last7Isos);
    }

    const weeklyRate =
      totalWeeklyTarget > 0
        ? Math.min(100, Math.round((totalWeeklyDone / totalWeeklyTarget) * 100))
        : null;

    return {
      totalHabits,
      completedToday,
      totalGoals,
      completedGoals,
      bestActiveStreak,
      weeklyRate,
    };
  }, [activeHabits, db.habit_logs, normalizedGoals, todayIso, last7Isos]);

  const filteredGoals = useMemo(() => {
    const list =
      scopeFilter === "all"
        ? normalizedGoals
        : normalizedGoals.filter((g) => g.scope === scopeFilter);
    return [...list].sort((a, b) => Number(a.is_completed) - Number(b.is_completed));
  }, [normalizedGoals, scopeFilter]);

  function openGoalModal(defaultScope?: GoalScope) {
    setGoalTitle("");
    setGoalScope(defaultScope ?? "daily");
    setGoalTarget(5);
    setGoalUnit("tasks");
    setGoalModalOpen(true);
  }

  function openHabitModal() {
    setHabitTitle("");
    setHabitDescription("");
    setHabitTargetPerWeek(7);
    setHabitModalOpen(true);
  }

  function handleAddGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    createGoal({
      title: goalTitle,
      scope: goalScope,
      target_value: goalTarget,
      unit: goalUnit,
    });
    setGoalModalOpen(false);
    toast.success("Goal created");
  }

  function handleAddHabit(e: React.FormEvent) {
    e.preventDefault();
    if (!habitTitle.trim()) return;
    createHabit({
      title: habitTitle,
      description: habitDescription,
      target_per_week: habitTargetPerWeek,
    });
    setHabitModalOpen(false);
    toast.success("Habit created");
  }

  function handleConfirmDelete() {
    if (!pendingDelete) return;
    if (pendingDelete.kind === "goal") {
      deleteGoal(pendingDelete.id);
      toast.success("Goal removed");
    } else {
      deleteHabit(pendingDelete.id);
      toast.success("Habit removed");
    }
    setPendingDelete(null);
  }

  const todayPct =
    metrics.totalHabits > 0
      ? Math.round((metrics.completedToday / metrics.totalHabits) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Compact Subheader & Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[13px] text-muted-foreground">
          Track daily targets, check off routines, and build lasting streaks.
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => openGoalModal()}>
            <Target className="h-3.5 w-3.5" />
            New Goal
          </Button>
          <Button variant="default" size="sm" onClick={openHabitModal}>
            <Plus className="h-3.5 w-3.5" />
            New Habit
          </Button>
        </div>
      </div>

      {/* Compact 4-Metric Strip */}
      <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Today&apos;s Check-in
          </p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tracking-[-0.02em] tabular-nums text-foreground">
              {metrics.totalHabits > 0
                ? `${metrics.completedToday}/${metrics.totalHabits}`
                : "—"}
            </span>
            {metrics.totalHabits > 0 && (
              <span className="text-xs tabular-nums text-muted-foreground">
                {todayPct}%
              </span>
            )}
          </div>
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300"
              style={{ width: `${todayPct}%` }}
            />
          </div>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Goals Completed
          </p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tracking-[-0.02em] tabular-nums text-foreground">
              {metrics.totalGoals > 0
                ? `${metrics.completedGoals}/${metrics.totalGoals}`
                : "—"}
            </span>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {metrics.totalGoals === 0
              ? "No goals yet"
              : `${metrics.totalGoals - metrics.completedGoals} remaining`}
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Best Active Streak
          </p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tracking-[-0.02em] tabular-nums text-foreground">
              {metrics.totalHabits > 0 ? `${metrics.bestActiveStreak}d` : "—"}
            </span>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {metrics.bestActiveStreak > 0
              ? "Keep the chain going"
              : "Log today to start"}
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Weekly Consistency
          </p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tracking-[-0.02em] tabular-nums text-foreground">
              {metrics.weeklyRate !== null ? `${metrics.weeklyRate}%` : "—"}
            </span>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {metrics.totalHabits > 0 ? "vs. weekly targets" : "Add a habit"}
          </p>
        </div>
      </div>

      {/* Daily Habits Section */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground">Habits</h2>
            <span className="text-xs tabular-nums text-muted-foreground">
              {db.habits.length}
            </span>
          </div>

          <div className="flex rounded-md border border-border bg-surface p-0.5">
            {(
              [
                { id: "week", label: "7-Day View" },
                { id: "heatmap", label: "Heatmap" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHabitView(tab.id)}
                className={cn(
                  "rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                  habitView === tab.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {db.habits.length === 0 ? (
          <EmptyState
            icon={<Flame className="h-5 w-5" />}
            title="No habits tracked yet"
            description="Create a small daily routine to track check-ins, weekly targets, and streaks."
            action={
              <Button size="sm" variant="default" onClick={openHabitModal}>
                <Plus className="h-3.5 w-3.5" />
                Create first habit
              </Button>
            }
          />
        ) : habitView === "heatmap" ? (
          <div className="space-y-3">
            {db.habits.map((habit) => {
              const streak = calculateHabitStreak(habit.id, db.habit_logs);
              const best = calculateBestStreak(habit.id, db.habit_logs);
              const weekDone = countCompletedOnDates(
                habit.id,
                db.habit_logs,
                last7Isos
              );
              const weekTarget = Math.max(1, habit.target_per_week || 7);
              return (
                <HabitHeatmap
                  key={habit.id}
                  habitIds={[habit.id]}
                  logs={db.habit_logs}
                  weekCount={52}
                  title={habit.title}
                  subtitle={`${streak}d current streak · Best ${best}d · ${weekDone}/${weekTarget} this week`}
                />
              );
            })}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
              {db.habits.map((habit) => {
                const doneDates = getDoneDateSet(habit.id, db.habit_logs);
                const doneToday = doneDates.has(todayIso);
                const streak = calculateHabitStreak(habit.id, db.habit_logs);
                const best = calculateBestStreak(habit.id, db.habit_logs);
                const weekDone = countCompletedOnDates(
                  habit.id,
                  db.habit_logs,
                  last7Isos
                );
                const weekTarget = Math.max(1, habit.target_per_week || 7);
                const metTarget = weekDone >= weekTarget;

                return (
                  <div
                    key={habit.id}
                    className="flex flex-col gap-3 p-4 transition-colors hover:bg-surface-muted/30 lg:flex-row lg:items-center lg:justify-between"
                  >
                    {/* Left: One-tap Today toggle + info */}
                    <div className="flex min-w-0 items-start gap-3">
                      <button
                        type="button"
                        onClick={() => toggleHabitLog(habit.id, todayIso)}
                        aria-label={
                          doneToday
                            ? `Unmark ${habit.title} for today`
                            : `Mark ${habit.title} done for today`
                        }
                        aria-pressed={doneToday}
                        className={cn(
                          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all cursor-pointer",
                          doneToday
                            ? "border-accent bg-accent text-white dark:text-[#0e0e0f]"
                            : "border-border-strong bg-surface text-transparent hover:border-accent hover:text-accent/60"
                        )}
                      >
                        <Check className="h-4 w-4 stroke-[2.5]" />
                      </button>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-[13.5px] font-medium text-foreground">
                            {habit.title}
                          </span>
                          <Badge variant={metTarget ? "accent" : "default"}>
                            {weekDone}/{weekTarget} wk
                          </Badge>
                        </div>
                        {habit.description && (
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {habit.description}
                          </p>
                        )}
                        <div className="mt-1 flex items-center gap-3 text-[11px] tabular-nums text-muted-foreground">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1",
                              streak > 0 && "font-medium text-foreground"
                            )}
                          >
                            <Flame
                              className={cn(
                                "h-3 w-3",
                                streak > 0
                                  ? "text-warning"
                                  : "text-muted-foreground"
                              )}
                            />
                            {streak}d streak
                          </span>
                          <span>Best {best}d</span>
                        </div>
                      </div>
                    </div>

                    {/* Right: 7-day interactive dot bar + delete */}
                    <div className="flex items-center justify-between gap-3 pl-11 lg:justify-end lg:pl-0">
                      <div className="flex items-center gap-1.5">
                        {last7Days.map((day) => {
                          const done = doneDates.has(day.iso);
                          return (
                            <button
                              key={day.iso}
                              type="button"
                              onClick={() => toggleHabitLog(habit.id, day.iso)}
                              title={`${habit.title} · ${day.label}${done ? " (Done)" : ""}`}
                              aria-label={`Toggle ${habit.title} on ${day.label}`}
                              aria-pressed={done}
                              className={cn(
                                "flex h-8 w-7 flex-col items-center justify-center rounded-md border text-[10px] font-medium transition-colors cursor-pointer",
                                done
                                  ? "border-accent bg-accent text-white dark:text-[#0e0e0f]"
                                  : day.isToday
                                    ? "border-border-strong bg-surface text-foreground hover:border-accent"
                                    : "border-border bg-surface-muted/40 text-muted-foreground hover:border-border-strong hover:text-foreground"
                              )}
                            >
                              {done ? (
                                <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                              ) : (
                                <span>{day.short}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground hover:bg-danger-soft hover:text-danger"
                        onClick={() =>
                          setPendingDelete({
                            kind: "habit",
                            id: habit.id,
                            title: habit.title,
                          })
                        }
                        aria-label={`Delete ${habit.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Full-year consistency heatmap */}
            <HabitHeatmap
              habitIds={habitIds}
              logs={db.habit_logs}
              weekCount={52}
              title="Yearly Consistency"
            />
          </div>
        )}
      </section>

      {/* Goals Section */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground">Goals</h2>
            <span className="text-xs tabular-nums text-muted-foreground">
              {filteredGoals.length}
            </span>
          </div>

          <div className="flex rounded-md border border-border bg-surface p-0.5">
            {(
              [
                { id: "all", label: "All" },
                { id: "daily", label: "Daily" },
                { id: "weekly", label: "Weekly" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScopeFilter(tab.id)}
                className={cn(
                  "rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                  scopeFilter === tab.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredGoals.length === 0 ? (
          <EmptyState
            icon={<Target className="h-5 w-5" />}
            title={
              scopeFilter === "all"
                ? "No goals set yet"
                : `No ${scopeFilter} goals yet`
            }
            description="Set a measurable daily or weekly target to keep momentum visible."
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  openGoalModal(scopeFilter === "all" ? "daily" : scopeFilter)
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add {scopeFilter === "all" ? "goal" : `${scopeFilter} goal`}
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredGoals.map((goal) => {
              const target = Math.max(1, goal.target_value);
              const pct = Math.round((goal.current_value / target) * 100);
              return (
                <div
                  key={goal.id}
                  className={cn(
                    "flex flex-col justify-between gap-4 rounded-lg border bg-surface p-4 transition-colors",
                    goal.is_completed
                      ? "border-accent/40 bg-accent-soft/40 dark:bg-accent-soft"
                      : "border-border hover:border-border-strong"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <ProgressRing
                        value={pct}
                        complete={goal.is_completed}
                        label={goal.title}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold text-foreground">
                          {goal.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <Badge variant={goal.is_completed ? "accent" : "default"}>
                            {goal.scope}
                          </Badge>
                          <span className="tabular-nums">
                            {goal.current_value}/{target} {goal.unit}
                          </span>
                          <span>·</span>
                          <span>{formatGoalPeriod(goal, todayIso)}</span>
                        </div>
                      </div>
                    </div>

                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="shrink-0 text-muted-foreground hover:bg-danger-soft hover:text-danger"
                      onClick={() =>
                        setPendingDelete({
                          kind: "goal",
                          id: goal.id,
                          title: goal.title,
                        })
                      }
                      aria-label={`Delete ${goal.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <div className="flex items-center justify-between border-t border-border pt-3">
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="icon-sm"
                        variant="outline"
                        disabled={goal.current_value <= 0}
                        onClick={() =>
                          updateGoalProgress(goal.id, goal.current_value - 1)
                        }
                        aria-label={`Decrease progress for ${goal.title}`}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="outline"
                        onClick={() =>
                          updateGoalProgress(goal.id, goal.current_value + 1)
                        }
                        aria-label={`Increase progress for ${goal.title}`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </Button>
                    </div>

                    {goal.is_completed ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => updateGoalProgress(goal.id, 0)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="accent"
                        onClick={() => updateGoalProgress(goal.id, target)}
                      >
                        <Check className="h-3.5 w-3.5" />
                        Mark complete
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* New Goal Modal */}
      {goalModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-goal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setGoalModalOpen(false);
          }}
        >
          <form
            onSubmit={handleAddGoal}
            className="w-full max-w-md space-y-4 rounded-lg border border-border bg-surface-elevated p-5 shadow-[var(--shadow-popover)]"
          >
            <div className="flex items-center justify-between">
              <h3
                id="new-goal-title"
                className="text-sm font-semibold text-foreground"
              >
                New Goal
              </h3>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setGoalModalOpen(false)}
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="goal-title-input"
                className="text-xs font-medium text-muted-foreground"
              >
                Goal title
              </label>
              <Input
                id="goal-title-input"
                autoFocus
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="e.g., Complete 5 deep work tasks"
              />
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                Cadence
              </span>
              <div className="grid grid-cols-2 gap-1.5 rounded-md border border-border bg-surface p-1">
                {(["daily", "weekly"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setGoalScope(s)}
                    className={cn(
                      "rounded py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer",
                      goalScope === s
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="goal-target-input"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Target
                </label>
                <Input
                  id="goal-target-input"
                  type="number"
                  min={1}
                  value={goalTarget}
                  onChange={(e) =>
                    setGoalTarget(Math.max(1, Number(e.target.value) || 1))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="goal-unit-input"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Unit
                </label>
                <Input
                  id="goal-unit-input"
                  value={goalUnit}
                  onChange={(e) => setGoalUnit(e.target.value)}
                  placeholder="tasks"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {UNIT_PRESETS.map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => setGoalUnit(unit)}
                  className={cn(
                    "rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
                    goalUnit === unit
                      ? "border-accent bg-accent-soft text-accent-foreground"
                      : "border-border bg-surface text-muted-foreground hover:text-foreground"
                  )}
                >
                  {unit}
                </button>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setGoalModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                variant="default"
                disabled={!goalTitle.trim()}
              >
                Create Goal
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* New Habit Modal */}
      {habitModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-habit-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHabitModalOpen(false);
          }}
        >
          <form
            onSubmit={handleAddHabit}
            className="w-full max-w-md space-y-4 rounded-lg border border-border bg-surface-elevated p-5 shadow-[var(--shadow-popover)]"
          >
            <div className="flex items-center justify-between">
              <h3
                id="new-habit-title"
                className="text-sm font-semibold text-foreground"
              >
                New Habit
              </h3>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setHabitModalOpen(false)}
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="habit-title-input"
                className="text-xs font-medium text-muted-foreground"
              >
                Habit name
              </label>
              <Input
                id="habit-title-input"
                autoFocus
                value={habitTitle}
                onChange={(e) => setHabitTitle(e.target.value)}
                placeholder="e.g., Practice 2 DSA problems"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="habit-desc-input"
                className="text-xs font-medium text-muted-foreground"
              >
                Note (optional)
              </label>
              <Textarea
                id="habit-desc-input"
                rows={2}
                value={habitDescription}
                onChange={(e) => setHabitDescription(e.target.value)}
                placeholder="Why this matters or cue to trigger it..."
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-muted-foreground">
                  Weekly target
                </span>
                <span className="tabular-nums font-medium text-foreground">
                  {habitTargetPerWeek}{" "}
                  {habitTargetPerWeek === 1 ? "day" : "days"} / week
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setHabitTargetPerWeek(n)}
                    className={cn(
                      "h-8 rounded-md border text-xs font-medium tabular-nums transition-colors cursor-pointer",
                      habitTargetPerWeek === n
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-surface text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setHabitModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                variant="default"
                disabled={!habitTitle.trim()}
              >
                Create Habit
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={pendingDelete !== null}
        title={
          pendingDelete?.kind === "goal" ? "Delete goal?" : "Delete habit?"
        }
        description={
          pendingDelete
            ? pendingDelete.kind === "goal"
              ? `Remove "${pendingDelete.title}" permanently.`
              : `Remove "${pendingDelete.title}" and all of its completion history permanently.`
            : ""
        }
        confirmLabel={
          pendingDelete?.kind === "goal" ? "Delete goal" : "Delete habit"
        }
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
