"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  Tooltip,
} from "recharts";
import {
  Search,
  Plus,
  Bell,
  Moon,
  Sun,
  Check,
  CheckSquare,
  FolderKanban,
  Clock,
  CheckCircle2,
  ArrowRight,
  CalendarDays,
} from "lucide-react";
import {
  calculateProjectProgress,
  updateTask,
} from "@/lib/storage/local-store";
import { useLocalDb } from "@/lib/storage/use-local-db";
import { getFirstName, useUserProfile } from "@/lib/storage/profile-store";
import { useAppSettings } from "@/lib/storage/settings-store";
import {
  cn,
  formatShortDate,
  getGreeting,
  toLocalIsoDate,
} from "@/lib/utils";
import type { Priority, TaskStatus } from "@/types/dayflow";
import { useShellActions } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/shared/progress-bar";

const PRIORITY_RANK: Record<Priority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const PRIORITY_DOT: Record<Priority, string> = {
  urgent: "bg-danger",
  high: "bg-warning",
  medium: "bg-info",
  low: "bg-muted-foreground/50",
};

interface FocusTaskRow {
  id: string;
  title: string;
  status: TaskStatus;
  priority: Priority;
  due_date: string | null;
  contextLabel?: string;
  isLocal: boolean;
}

export function DashboardView() {
  const { openSearch, openQuickAdd } = useShellActions();
  const { resolvedTheme, setTheme } = useTheme();
  const localDb = useLocalDb();
  const profile = useUserProfile();
  const settings = useAppSettings();
  const firstName = getFirstName(profile.displayName);

  const [alertsOpen, setAlertsOpen] = useState(false);

  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const greeting = useSyncExternalStore(
    () => () => {},
    () => getGreeting(new Date(), profile.timezone),
    () => "Welcome back"
  );

  const formattedDate = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return new Intl.DateTimeFormat("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          timeZone: profile.timezone || undefined,
        }).format(new Date());
      } catch {
        return new Intl.DateTimeFormat("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
        }).format(new Date());
      }
    },
    () => ""
  );

  const today = useMemo(() => toLocalIsoDate(new Date(), profile.timezone), [profile.timezone]);

  // Build unified view model (auto-synced to Neon PostgreSQL when signed in)
  const vm = useMemo(() => {
    const allTasks = localDb.tasks.filter((t) => !t.deleted_at);
    const projectNameById = new Map(
      localDb.projects.filter((p) => !p.deleted_at).map((p) => [p.id, p.name])
    );

    const focusCandidates = allTasks.filter(
      (t) =>
        !t.due_date ||
        t.due_date <= today ||
        t.completed_at !== null && toLocalIsoDate(new Date(t.completed_at)) === today
    );

    const sortedFocus: FocusTaskRow[] = [...focusCandidates]
      .sort((a, b) => {
        const aDone = a.status === "completed" ? 1 : 0;
        const bDone = b.status === "completed" ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
        const aOver = a.due_date && a.due_date < today ? 0 : 1;
        const bOver = b.due_date && b.due_date < today ? 0 : 1;
        if (aOver !== bOver) return aOver - bOver;
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      })
      .slice(0, 8)
      .map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        priority: t.priority,
        due_date: t.due_date,
        contextLabel: t.project_id
          ? projectNameById.get(t.project_id)
          : t.category || undefined,
        isLocal: true,
      }));

    const activeProjectsList = localDb.projects
      .filter(
        (p) =>
          !p.deleted_at &&
          p.status !== "completed" &&
          p.status !== "deployed"
      )
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));

    const in14 = new Date();
    in14.setDate(in14.getDate() + 14);
    const in14Str = toLocalIsoDate(in14);

    const upcomingItems = [
      ...allTasks
        .filter(
          (t) =>
            t.status !== "completed" &&
            t.due_date &&
            t.due_date >= today &&
            t.due_date <= in14Str
        )
        .map((t) => ({
          id: `task-${t.id}`,
          title: t.title,
          date: t.due_date!,
          meta: t.project_id
            ? projectNameById.get(t.project_id) ?? "Task"
            : "Task due",
          href: "/tasks",
        })),
      ...activeProjectsList
        .filter(
          (p) => p.deadline && p.deadline >= today && p.deadline <= in14Str
        )
        .map((p) => ({
          id: `proj-${p.id}`,
          title: p.name,
          date: p.deadline!,
          meta: "Project deadline",
          href: `/projects/${p.id}`,
        })),
      ...localDb.calendar_events
        .filter((e) => !e.deleted_at && e.event_date >= today && e.event_date <= in14Str)
        .map((e) => ({
          id: `ev-${e.id}`,
          title: e.title,
          date: e.event_date,
          meta: e.category,
          href: "/calendar",
        })),
      ...localDb.hackathons.flatMap((h) => {
        if (h.deleted_at) return [];
        const entries: Array<{
          id: string;
          title: string;
          date: string;
          meta: string;
          href: string;
        }> = [];
        if (
          h.status === "interested" &&
          h.registration_deadline &&
          h.registration_deadline >= today &&
          h.registration_deadline <= in14Str
        ) {
          entries.push({
            id: `hack-reg-${h.id}`,
            title: h.name,
            date: h.registration_deadline,
            meta: "Hackathon reg due",
            href: "/hackathons",
          });
        }
        if (
          h.status !== "missed" &&
          h.status !== "completed" &&
          h.status !== "submitted" &&
          h.status !== "won" &&
          h.start_date &&
          h.start_date >= today &&
          h.start_date <= in14Str
        ) {
          entries.push({
            id: `hack-start-${h.id}`,
            title: h.name,
            date: h.start_date,
            meta: "Hackathon",
            href: "/hackathons",
          });
        }
        return entries;
      }),
    ]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 5);

    const overdueAlerts = allTasks
      .filter((t) => t.status !== "completed" && t.due_date && t.due_date < today)
      .map((t) => ({
        id: `ov-${t.id}`,
        title: t.title,
        badge: "Overdue",
        href: "/tasks",
      }));

    const windowDays =
      settings.dueReminderWindow === "same_day"
        ? 0
        : settings.dueReminderWindow === "3d"
          ? 3
          : 1;
    const dueCutoffDate = new Date(`${today}T00:00:00`);
    dueCutoffDate.setDate(dueCutoffDate.getDate() + windowDays);
    const dueCutoffIso = toLocalIsoDate(dueCutoffDate);
    const dueSoonAlerts = allTasks
      .filter(
        (t) =>
          t.status !== "completed" &&
          t.due_date &&
          t.due_date >= today &&
          t.due_date <= dueCutoffIso
      )
      .map((t) => ({
        id: `due-${t.id}`,
        title: t.title,
        badge: t.due_date === today ? "Due today" : "Due soon",
        href: "/tasks",
      }));

    const activeSubjectIds = new Set(
      localDb.subjects.filter((s) => !s.deleted_at).map((s) => s.id)
    );
    const activeChapterIds = new Set(
      localDb.chapters
        .filter((c) => !c.deleted_at && activeSubjectIds.has(c.subject_id))
        .map((c) => c.id)
    );

    const revisionAlerts = localDb.study_topics
      .filter(
        (tp) =>
          !tp.deleted_at &&
          activeChapterIds.has(tp.chapter_id) &&
          tp.status === "revision_pending"
      )
      .map((tp) => ({
        id: `rev-${tp.id}`,
        title: tp.title,
        badge: "Revision",
        href: "/studies",
      }));

    const allAlerts = [...overdueAlerts, ...dueSoonAlerts, ...revisionAlerts];

    return {
      tasksTotal: allTasks.length,
      tasksCompleted: allTasks.filter((t) => t.status === "completed").length,
      tasksPending: allTasks.filter((t) => t.status !== "completed").length,
      tasksOverdue: overdueAlerts.length,
      projectsActive: activeProjectsList.length,
      todayTasks: sortedFocus,
      todayTotalCount: focusCandidates.length,
      todayCompletedCount: focusCandidates.filter((t) => t.status === "completed").length,
      activeProjects: activeProjectsList.slice(0, 3).map((p) => ({
        id: p.id,
        name: p.name,
        status: p.status,
        progress: calculateProjectProgress(p, localDb.tasks),
        start_date: p.start_date,
        deadline: p.deadline,
      })),
      upcoming: upcomingItems,
      alerts: allAlerts.slice(0, 6),
      totalAlertsCount: allAlerts.length,
    };
  }, [localDb, today, settings.dueReminderWindow]);

  // Compact 7-day weekly overview
  const weekly = useMemo(() => {
    const completedAll = localDb.tasks.filter(
      (t) => !t.deleted_at && t.status === "completed" && t.completed_at
    );
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const iso = toLocalIsoDate(d);
      const count = completedAll.filter(
        (t) => t.completed_at && toLocalIsoDate(new Date(t.completed_at)) === iso
      ).length;
      return {
        label: new Intl.DateTimeFormat("en-US", { weekday: "narrow" }).format(d),
        dayName: new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(d),
        iso,
        count,
        isToday: iso === today,
      };
    });
    const completedWeek = days.reduce((acc, d) => acc + d.count, 0);
    return {
      days,
      completedWeek,
      remaining: vm.tasksPending,
    };
  }, [localDb.tasks, today, vm.tasksPending]);

  const focusTotal = vm.todayTotalCount;
  const focusDone = vm.todayCompletedCount;
  const focusPct = focusTotal > 0 ? Math.round((focusDone / focusTotal) * 100) : 0;

  function handleToggleTask(row: FocusTaskRow) {
    const nextStatus: TaskStatus =
      row.status === "completed" ? "not_started" : "completed";
    updateTask(row.id, { status: nextStatus });
  }

  return (
    <div className="space-y-8">
      {/* 1. Compact Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-muted-foreground">
            {firstName ? `${greeting}, ${firstName}` : greeting}
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-foreground">
            Your Overview
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Here&apos;s what&apos;s happening with your day.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {formattedDate && (
            <span className="hidden lg:inline-flex h-8 items-center rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-muted-foreground">
              {formattedDate}
            </span>
          )}

          <button
            type="button"
            onClick={openSearch}
            className="hidden sm:inline-flex h-8 items-center gap-2 rounded-lg border border-border bg-surface px-2.5 text-xs text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground cursor-pointer"
            aria-label="Search DAYFLOW"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Search</span>
          </button>

          <div className="relative">
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => setAlertsOpen((v) => !v)}
              aria-label="Notifications"
              className="relative"
            >
              <Bell className="h-3.5 w-3.5 text-muted-foreground" />
              {settings.showOverdueDot && vm.alerts.length > 0 && (
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-danger" />
              )}
            </Button>

            {alertsOpen && (
              <div className="absolute right-0 z-40 mt-2 w-72 rounded-lg border border-border bg-surface-elevated p-1.5 shadow-[var(--shadow-popover)]">
                <p className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Notifications
                </p>
                {vm.alerts.length === 0 ? (
                  <p className="px-2 py-4 text-center text-xs text-muted-foreground">
                    You&apos;re all caught up.
                  </p>
                ) : (
                  <div className="space-y-0.5">
                    {vm.alerts.map((alert) => (
                      <Link
                        key={alert.id}
                        href={alert.href}
                        onClick={() => setAlertsOpen(false)}
                        className="flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-xs hover:bg-surface-muted"
                      >
                        <span className="truncate font-medium text-foreground">
                          {alert.title}
                        </span>
                        <span
                          className={cn(
                            "shrink-0 text-[10px] font-medium",
                            alert.badge === "Overdue"
                              ? "text-danger"
                              : "text-warning"
                          )}
                        >
                          {alert.badge}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <Button
            variant="outline"
            size="icon-sm"
            onClick={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
            aria-label="Toggle color theme"
            className="hidden md:inline-flex"
          >
            {mounted && resolvedTheme === "dark" ? (
              <Sun className="h-3.5 w-3.5 text-muted-foreground" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-muted-foreground" />
            )}
          </Button>

          <Button
            variant="default"
            size="sm"
            onClick={() => openQuickAdd("task")}
            className="h-8 gap-1.5 px-3"
          >
            <Plus className="h-3.5 w-3.5" />
            Quick Add
          </Button>
        </div>
      </header>

      {/* 2. Compact 4-Card Statistics Row */}
      <section
        aria-label="Key metrics"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Tasks
            </span>
            <CheckSquare className="h-3.5 w-3.5 text-muted-foreground/70" />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
            {vm.tasksTotal}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {vm.tasksCompleted} completed
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Projects
            </span>
            <FolderKanban className="h-3.5 w-3.5 text-muted-foreground/70" />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
            {vm.projectsActive}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Active now
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Pending
            </span>
            <Clock className="h-3.5 w-3.5 text-muted-foreground/70" />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
            {vm.tasksPending}
          </p>
          <p
            className={cn(
              "mt-0.5 text-[11px]",
              vm.tasksOverdue > 0 ? "text-danger" : "text-muted-foreground"
            )}
          >
            {vm.tasksOverdue > 0
              ? `${vm.tasksOverdue} overdue`
              : "Needs attention"}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Completed
            </span>
            <CheckCircle2 className="h-3.5 w-3.5 text-accent" />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
            {vm.tasksCompleted}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {vm.tasksTotal > 0
              ? `${Math.round((vm.tasksCompleted / vm.tasksTotal) * 100)}% done overall`
              : "No tasks yet"}
          </p>
        </div>
      </section>

      {/* 3. Balanced Two-Column Main Content */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        {/* LEFT COLUMN (Primary Focus) */}
        <div className="space-y-6">
          {/* Today's Tasks */}
          <section className="rounded-xl border border-border bg-surface">
            <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-3.5">
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-semibold tracking-tight text-foreground">
                  Today&apos;s Tasks
                </h2>
                {focusTotal > 0 && (
                  <span className="flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span className="hidden sm:inline tabular-nums">
                      {focusDone}/{focusTotal}
                      {profile.dailyTaskGoal > 0 && ` · Goal ${profile.dailyTaskGoal}`}
                    </span>
                    <span className="w-16">
                      <ProgressBar
                        value={focusPct}
                        className="h-1.5"
                        label="Today's completion"
                      />
                    </span>
                  </span>
                )}
              </div>
              <Link
                href="/tasks"
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                View all tasks
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {vm.todayTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-5 py-10 text-center">
                <CheckCircle2 className="h-5 w-5 text-accent/80" />
                <p className="mt-2 text-sm font-medium text-foreground">
                  Nothing pressing for today
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Add a task to focus on what matters most.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openQuickAdd("task")}
                  className="mt-3.5 h-8"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add task
                </Button>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {vm.todayTasks.map((task) => {
                  const done = task.status === "completed";
                  const overdue =
                    !done && Boolean(task.due_date && task.due_date < today);
                  return (
                    <li
                      key={task.id}
                      className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface-muted/40"
                    >
                      <button
                        type="button"
                        onClick={() => void handleToggleTask(task)}
                        className={cn(
                          "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer",
                          done
                            ? "border-accent bg-accent text-white dark:text-[#0e0e0f]"
                            : "border-border-strong hover:border-accent"
                        )}
                        aria-label={`Mark "${task.title}" as ${
                          done ? "incomplete" : "complete"
                        }`}
                      >
                        {done && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                      </button>

                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "truncate text-[13.5px] font-medium",
                            done
                              ? "text-muted-foreground"
                              : "text-foreground"
                          )}
                        >
                          {task.title}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2.5 text-[11px]">
                        {task.contextLabel && (
                          <span className="hidden sm:inline rounded-md bg-surface-muted px-1.5 py-0.5 text-muted-foreground">
                            {task.contextLabel}
                          </span>
                        )}
                        <span
                          className="inline-flex items-center gap-1 capitalize text-muted-foreground"
                          title={`Priority: ${task.priority}`}
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              PRIORITY_DOT[task.priority]
                            )}
                          />
                          <span className="hidden sm:inline">{task.priority}</span>
                        </span>
                        {task.due_date && (
                          <span
                            className={cn(
                              "tabular-nums",
                              overdue ? "font-medium text-danger" : "text-muted-foreground"
                            )}
                          >
                            {formatShortDate(task.due_date)}
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Active Projects (top 3) */}
          <section className="rounded-xl border border-border bg-surface">
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <h2 className="text-sm font-semibold tracking-tight text-foreground">
                Active Projects
              </h2>
              <Link
                href="/projects"
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                View all
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {vm.activeProjects.length === 0 ? (
              <div className="flex items-center justify-between px-5 py-6">
                <p className="text-xs text-muted-foreground">
                  No active projects yet. Start one to track milestones and progress.
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => openQuickAdd("project")}
                  className="shrink-0 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New
                </Button>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {vm.activeProjects.map((project) => (
                  <li key={project.id}>
                    <Link
                      href={`/projects/${project.id}`}
                      className="block px-5 py-3.5 transition-colors hover:bg-surface-muted/40"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-medium text-foreground">
                            {project.name}
                          </p>
                          <p className="mt-0.5 text-[11px] capitalize text-muted-foreground">
                            {project.status.replaceAll("_", " ")}
                            {project.start_date &&
                              ` · Started ${formatShortDate(project.start_date)}`}
                            {project.deadline &&
                              ` · Due ${formatShortDate(project.deadline)}`}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
                          {project.progress}%
                        </span>
                      </div>
                      <ProgressBar
                        value={project.progress}
                        className="mt-2.5 h-1.5"
                        label={`${project.name} progress`}
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN (Secondary Context) */}
        <div className="space-y-6">
          {/* Upcoming (3-5 items) */}
          <section className="rounded-xl border border-border bg-surface">
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <h2 className="text-sm font-semibold tracking-tight text-foreground">
                Upcoming
              </h2>
              <Link
                href="/calendar"
                className="text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                Calendar
              </Link>
            </div>

            {vm.upcoming.length === 0 ? (
              <div className="flex items-center gap-2.5 px-5 py-6 text-xs text-muted-foreground">
                <CalendarDays className="h-4 w-4 shrink-0 opacity-60" />
                <span>No upcoming deadlines or events.</span>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {vm.upcoming.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface-muted/40"
                    >
                      <span className="w-12 shrink-0 rounded-md bg-surface-muted px-1.5 py-1 text-center text-[10.5px] font-medium tabular-nums text-foreground">
                        {formatShortDate(item.date)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-foreground">
                          {item.title}
                        </p>
                        <p className="truncate text-[11px] capitalize text-muted-foreground">
                          {item.meta}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Weekly Overview (moved under Upcoming for balanced 2-column layout) */}
          <section className="rounded-lg border border-border bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold tracking-tight text-foreground">
                Weekly Overview
              </h2>
              <Link
                href="/analytics"
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                Analytics
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="flex items-baseline gap-5">
              <div>
                <span className="text-xl font-semibold tabular-nums text-foreground">
                  {weekly.completedWeek}
                </span>
                <span className="ml-1.5 text-xs text-muted-foreground">
                  completed
                </span>
              </div>
              <div>
                <span className="text-xl font-semibold tabular-nums text-foreground">
                  {weekly.remaining}
                </span>
                <span className="ml-1.5 text-xs text-muted-foreground">
                  remaining
                </span>
              </div>
            </div>

            <div className="h-24 w-full">
              {mounted && (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weekly.days} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                    <XAxis
                      dataKey="label"
                      tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "var(--surface-muted)", opacity: 0.7 }}
                      contentStyle={{
                        backgroundColor: "var(--surface-elevated)",
                        borderColor: "var(--border)",
                        borderRadius: "8px",
                        fontSize: "11px",
                        color: "var(--foreground)",
                        padding: "4px 8px",
                      }}
                    itemStyle={{ color: "var(--foreground)" }}
                    formatter={(value) => [`${String(value)} tasks`, "Completed"]}
                    labelFormatter={(_, payload) =>
                      String(payload?.[0]?.payload?.dayName ?? "")
                    }
                  />
                    <Bar dataKey="count" radius={[3, 3, 0, 0]} maxBarSize={20}>
                      {weekly.days.map((entry) => (
                        <Cell
                          key={entry.iso}
                          fill={entry.isToday ? "var(--accent)" : "var(--border-strong)"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>
        </div>
      </div>

    </div>
  );
}
