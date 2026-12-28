"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
  Plus,
  Trash2,
  ExternalLink,
} from "lucide-react";
import {
  createId,
  createTask,
  getProjectProgressBreakdown,
  softDeleteTask,
  updateProject,
  updateTask,
} from "@/lib/storage/local-store";
import { useLocalDb } from "@/lib/storage/use-local-db";
import {
  PROJECT_STATUSES,
  type FeatureBucket,
  type IssueSeverity,
  type IssueStatus,
} from "@/lib/storage/types";
import type { ProjectStatus } from "@/types/dayflow";
import { cn, formatShortDate, safeExternalUrl } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/shared/progress-bar";

type TabId =
  | "overview"
  | "features"
  | "tasks"
  | "issues"
  | "future"
  | "notes"
  | "activity";

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "features", label: "Features" },
  { id: "tasks", label: "Tasks" },
  { id: "issues", label: "Bugs & Issues" },
  { id: "future", label: "Future Improvements" },
  { id: "notes", label: "Project Notes" },
  { id: "activity", label: "Activity" },
];

export function ProjectDetailView({ projectId }: { projectId: string }) {
  const db = useLocalDb();
  const project =
    db.projects.find((p) => p.id === projectId && !p.deleted_at) ?? null;

  const [tab, setTab] = useState<TabId>("overview");
  const [featureTitle, setFeatureTitle] = useState("");
  const [futureTitle, setFutureTitle] = useState("");
  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [milestoneDate, setMilestoneDate] = useState("");
  const [issueTitle, setIssueTitle] = useState("");
  const [issueSeverity, setIssueSeverity] = useState<IssueSeverity>("medium");
  const [taskTitle, setTaskTitle] = useState("");

  if (!project) {
    return (
      <div className="mx-auto max-w-lg py-20 text-center">
        <p className="text-sm font-medium text-foreground">Project not found</p>
        <p className="mt-1 text-xs text-muted-foreground">
          It may have been moved to Trash or removed.
        </p>
        <Link href="/projects" className="mt-4 inline-block">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Projects
          </Button>
        </Link>
      </div>
    );
  }

  const progress = getProjectProgressBreakdown(project, db.tasks);
  const pct = progress.pct;
  const projectTasks = db.tasks.filter(
    (t) => !t.deleted_at && t.project_id === project.id
  );
  const completedFeatures = project.features.filter((f) => f.bucket === "completed");
  const remainingFeatures = project.features.filter((f) => f.bucket === "remaining");
  const futureFeatures = project.features.filter((f) => f.bucket === "future");
  const openIssuesCount = project.issues.filter(
    (i) => i.status === "open" || i.status === "in_progress"
  ).length;
  const activityCount = project.activity.length;

  const githubSafe = safeExternalUrl(project.github_url);
  const liveSafe = safeExternalUrl(project.live_url);
  const docsSafe = safeExternalUrl(project.docs_url);

  function addFeature(bucket: FeatureBucket, value: string, clear: () => void) {
    if (!project || !value.trim()) return;
    updateProject(
      project.id,
      {
        features: [
          ...project.features,
          {
            id: createId(),
            title: value.trim(),
            description: "",
            bucket,
            priority: "medium",
          },
        ],
      },
      `Added ${bucket === "future" ? "future improvement" : `${bucket} feature`}: ${value.trim()}`
    );
    clear();
  }

  function getTabCount(id: TabId): number | null {
    switch (id) {
      case "features":
        return completedFeatures.length + remainingFeatures.length;
      case "tasks":
        return projectTasks.length;
      case "issues":
        return openIssuesCount;
      case "future":
        return futureFeatures.length;
      case "activity":
        return activityCount;
      default:
        return null;
    }
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Projects
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {githubSafe && (
            <a
              href={githubSafe}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
            >
              GitHub
              <ExternalLink className="h-3 w-3 text-muted-foreground" />
            </a>
          )}
          {liveSafe && (
            <a
              href={liveSafe}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
            >
              Live Demo
              <ExternalLink className="h-3 w-3 text-muted-foreground" />
            </a>
          )}
          {docsSafe && (
            <a
              href={docsSafe}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
            >
              Docs
              <ExternalLink className="h-3 w-3 text-muted-foreground" />
            </a>
          )}
          <select
            value={project.status}
            onChange={(e) =>
              updateProject(
                project.id,
                { status: e.target.value as ProjectStatus },
                `Changed status to ${e.target.value.replaceAll("_", " ")}`
              )
            }
            aria-label="Project status"
            className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-foreground transition-colors focus:border-border-strong focus:outline-none"
          >
            {PROJECT_STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Project Header */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 space-y-1">
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground">
              {project.name}
            </h1>
            {project.description && (
              <p className="max-w-2xl text-[13px] leading-relaxed text-muted-foreground">
                {project.description}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-3 text-xs">
            {project.start_date && (
              <span className="text-muted-foreground">
                Started {formatShortDate(project.start_date)}
              </span>
            )}
            {project.deadline && (
              <span className="text-muted-foreground">
                Due {formatShortDate(project.deadline)}
              </span>
            )}
            {project.progress_mode === "auto" && progress.total > 0 && (
              <span className="tabular-nums text-muted-foreground">
                {progress.done}/{progress.total}
              </span>
            )}
            <span className="font-semibold tabular-nums text-foreground">
              {pct}%
            </span>
            <button
              type="button"
              onClick={() =>
                updateProject(project.id, {
                  progress_mode:
                    project.progress_mode === "auto" ? "manual" : "auto",
                  manual_progress: pct,
                })
              }
              title={
                project.progress_mode === "auto"
                  ? progress.source === "status"
                    ? progress.total > 0
                      ? `Uses the higher of your project stage (${pct}%) and linked items (${progress.done}/${progress.total}). Click to override manually.`
                      : "Based on current project status. Add features, milestones, or linked tasks for item-level tracking."
                    : "Counts features, milestones, and linked tasks (including in-progress steps and subtasks). Click to override manually."
                  : "Manual override active. Click to switch back to auto calculation."
              }
              className="rounded-[5px] border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
            >
              {project.progress_mode === "auto" ? "Auto" : "Manual"}
            </button>
          </div>
        </div>

        <ProgressBar value={pct} className="h-1.5" label={`${project.name} progress`} />

        {project.progress_mode === "manual" && (
          <input
            type="range"
            min={0}
            max={100}
            value={project.manual_progress}
            onChange={(e) =>
              updateProject(project.id, {
                manual_progress: Number(e.target.value),
              })
            }
            aria-label="Manual project progress"
            className="w-full max-w-sm accent-accent"
          />
        )}
      </div>

      {/* Minimal Underline Tabs */}
      <nav
        aria-label="Project sections"
        className="flex gap-5 overflow-x-auto border-b border-border"
      >
        {TABS.map((t) => {
          const active = tab === t.id;
          const count = getTabCount(t.id);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "relative inline-flex shrink-0 items-center gap-1.5 pb-2.5 text-[13px] transition-colors cursor-pointer",
                active
                  ? "font-medium text-foreground"
                  : "font-normal text-muted-foreground hover:text-foreground"
              )}
            >
              <span>{t.label}</span>
              {count !== null && count > 0 && (
                <span className="text-[11px] tabular-nums text-muted-foreground">
                  {count}
                </span>
              )}
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-[1.5px] bg-foreground" />
              )}
            </button>
          );
        })}
      </nav>

      {/* OVERVIEW */}
      {tab === "overview" && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="space-y-6">
            <section className="space-y-2">
              <h2 className="text-[13px] font-semibold text-foreground">Goals</h2>
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                {project.goals || "No goals recorded yet for this project."}
              </p>
            </section>

            <section className="space-y-3 border-t border-border pt-6">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold text-foreground">
                  Milestones
                </h2>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {project.milestones.filter((m) => m.is_completed).length}/
                  {project.milestones.length} done
                </span>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!milestoneTitle.trim()) return;
                  updateProject(
                    project.id,
                    {
                      milestones: [
                        ...project.milestones,
                        {
                          id: createId(),
                          title: milestoneTitle.trim(),
                          due_date: milestoneDate || null,
                          is_completed: false,
                        },
                      ],
                    },
                    `Added milestone: ${milestoneTitle.trim()}`
                  );
                  setMilestoneTitle("");
                  setMilestoneDate("");
                }}
                className="flex flex-wrap gap-2"
              >
                <Input
                  value={milestoneTitle}
                  onChange={(e) => setMilestoneTitle(e.target.value)}
                  placeholder="Add a milestone..."
                  className="h-8 flex-1 text-xs"
                />
                <Input
                  type="date"
                  value={milestoneDate}
                  onChange={(e) => setMilestoneDate(e.target.value)}
                  className="h-8 w-36 text-xs"
                  aria-label="Milestone date"
                />
                <Button type="submit" size="sm" variant="outline">
                  Add
                </Button>
              </form>

              {project.milestones.length > 0 && (
                <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
                  {project.milestones.map((m) => (
                    <li
                      key={m.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          updateProject(
                            project.id,
                            {
                              milestones: project.milestones.map((x) =>
                                x.id === m.id
                                  ? { ...x, is_completed: !x.is_completed }
                                  : x
                              ),
                            },
                            `${m.is_completed ? "Reopened" : "Completed"} milestone: ${m.title}`
                          )
                        }
                        className="flex min-w-0 items-center gap-2.5 text-left cursor-pointer"
                      >
                        <span
                          className={cn(
                            "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                            m.is_completed
                              ? "border-accent bg-accent text-white dark:text-[#0e0e0f]"
                              : "border-border-strong"
                          )}
                        >
                          {m.is_completed && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                        </span>
                        <span
                          className={cn(
                            "truncate",
                            m.is_completed
                              ? "text-muted-foreground"
                              : "text-foreground"
                          )}
                        >
                          {m.title}
                        </span>
                      </button>
                      <div className="flex shrink-0 items-center gap-2">
                        {m.due_date && (
                          <span className="text-xs tabular-nums text-muted-foreground">
                            {formatShortDate(m.due_date)}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            updateProject(
                              project.id,
                              {
                                milestones: project.milestones.filter(
                                  (x) => x.id !== m.id
                                ),
                              },
                              `Removed milestone: ${m.title}`
                            )
                          }
                          className="rounded p-1 text-muted-foreground hover:text-danger cursor-pointer"
                          aria-label={`Remove milestone ${m.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside className="space-y-5">
            <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                Summary
              </h2>
              <dl className="space-y-2.5 text-[13px]">
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">Completed features</dt>
                  <dd className="font-medium tabular-nums text-foreground">
                    {completedFeatures.length}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">Remaining features</dt>
                  <dd className="font-medium tabular-nums text-foreground">
                    {remainingFeatures.length}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">Open issues</dt>
                  <dd className="font-medium tabular-nums text-foreground">
                    {openIssuesCount}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">Linked tasks</dt>
                  <dd className="font-medium tabular-nums text-foreground">
                    {projectTasks.length}
                  </dd>
                </div>
              </dl>

              <div className="border-t border-border pt-3 space-y-2.5">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Timeline
                </p>
                <div className="space-y-2">
                  <div className="space-y-1">
                    <label className="text-[11px] text-muted-foreground">
                      Start date
                    </label>
                    <Input
                      type="date"
                      value={project.start_date ?? ""}
                      onChange={(e) =>
                        updateProject(
                          project.id,
                          { start_date: e.target.value || null },
                          e.target.value
                            ? `Updated start date to ${formatShortDate(e.target.value)}`
                            : "Cleared start date"
                        )
                      }
                      className="h-8 text-xs"
                      aria-label="Project start date"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-muted-foreground">
                      Deadline (optional)
                    </label>
                    <Input
                      type="date"
                      value={project.deadline ?? ""}
                      onChange={(e) =>
                        updateProject(
                          project.id,
                          { deadline: e.target.value || null },
                          e.target.value
                            ? `Updated deadline to ${formatShortDate(e.target.value)}`
                            : "Cleared deadline"
                        )
                      }
                      className="h-8 text-xs"
                      aria-label="Project deadline"
                    />
                  </div>
                </div>
              </div>

              {project.tech_stack.length > 0 && (
                <div className="border-t border-border pt-3">
                  <p className="mb-2 text-[11px] font-medium text-muted-foreground">
                    Technologies
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {project.tech_stack.map((tech) => (
                      <Badge key={tech}>{tech}</Badge>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </aside>
        </div>
      )}

      {/* FEATURES (Remaining + Completed grouped cleanly) */}
      {tab === "features" && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addFeature("remaining", featureTitle, () => setFeatureTitle(""));
            }}
            className="flex gap-2"
          >
            <Input
              value={featureTitle}
              onChange={(e) => setFeatureTitle(e.target.value)}
              placeholder="Add a feature to build..."
              className="max-w-lg"
            />
            <Button type="submit" size="default" disabled={!featureTitle.trim()}>
              <Plus className="h-3.5 w-3.5" />
              Add Feature
            </Button>
          </form>

          <div className="space-y-6">
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  Remaining ({remainingFeatures.length})
                </h2>
              </div>
              {remainingFeatures.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
                  No remaining features.
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
                  {remainingFeatures.map((f) => (
                    <li
                      key={f.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          updateProject(
                            project.id,
                            {
                              features: project.features.map((item) =>
                                item.id === f.id ? { ...item, bucket: "completed" } : item
                              ),
                            },
                            `Completed feature: ${f.title}`
                          )
                        }
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                      >
                        <span className="h-4 w-4 shrink-0 rounded-full border border-border-strong hover:border-accent" />
                        <span className="truncate text-foreground">{f.title}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateProject(project.id, {
                            features: project.features.filter((item) => item.id !== f.id),
                          })
                        }
                        className="rounded p-1 text-muted-foreground hover:text-danger cursor-pointer"
                        aria-label={`Remove ${f.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-2.5">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                Completed ({completedFeatures.length})
              </h2>
              {completedFeatures.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
                  No completed features yet.
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
                  {completedFeatures.map((f) => (
                    <li
                      key={f.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          updateProject(
                            project.id,
                            {
                              features: project.features.map((item) =>
                                item.id === f.id ? { ...item, bucket: "remaining" } : item
                              ),
                            },
                            `Reopened feature: ${f.title}`
                          )
                        }
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                      >
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-accent bg-accent text-white dark:text-[#0e0e0f]">
                          <Check className="h-2.5 w-2.5" strokeWidth={3} />
                        </span>
                        <span className="truncate text-muted-foreground">
                          {f.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateProject(project.id, {
                            features: project.features.filter((item) => item.id !== f.id),
                          })
                        }
                        className="rounded p-1 text-muted-foreground hover:text-danger cursor-pointer"
                        aria-label={`Remove ${f.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TASKS */}
      {tab === "tasks" && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!taskTitle.trim()) return;
              createTask({ title: taskTitle, project_id: project.id });
              setTaskTitle("");
              toast.success("Task added to project");
            }}
            className="flex gap-2"
          >
            <Input
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Add a task linked to this project..."
              className="max-w-lg"
            />
            <Button type="submit" disabled={!taskTitle.trim()}>
              <Plus className="h-3.5 w-3.5" />
              Add Task
            </Button>
          </form>

          {projectTasks.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-xs text-muted-foreground">
              No tasks linked to this project yet.
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
              {projectTasks.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]"
                >
                  <button
                    type="button"
                    onClick={() =>
                      updateTask(t.id, {
                        status: t.status === "completed" ? "not_started" : "completed",
                      })
                    }
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                  >
                    <span
                      className={cn(
                        "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                        t.status === "completed"
                          ? "border-accent bg-accent text-white dark:text-[#0e0e0f]"
                          : "border-border-strong"
                      )}
                    >
                      {t.status === "completed" && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                    </span>
                    <span
                      className={cn(
                        "truncate",
                        t.status === "completed"
                          ? "text-muted-foreground"
                          : "text-foreground"
                      )}
                    >
                      {t.title}
                    </span>
                  </button>
                  <div className="flex items-center gap-2">
                    <Badge>{t.priority}</Badge>
                    <button
                      type="button"
                      onClick={() => softDeleteTask(t.id)}
                      className="rounded p-1 text-muted-foreground hover:text-danger cursor-pointer"
                      aria-label={`Delete ${t.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* BUGS & ISSUES */}
      {tab === "issues" && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!issueTitle.trim()) return;
              updateProject(
                project.id,
                {
                  issues: [
                    {
                      id: createId(),
                      title: issueTitle.trim(),
                      description: "",
                      severity: issueSeverity,
                      status: "open",
                    },
                    ...project.issues,
                  ],
                },
                `Logged issue: ${issueTitle.trim()}`
              );
              setIssueTitle("");
            }}
            className="flex flex-wrap gap-2"
          >
            <Input
              value={issueTitle}
              onChange={(e) => setIssueTitle(e.target.value)}
              placeholder="Describe a bug or issue..."
              className="flex-1 min-w-[200px]"
            />
            <select
              value={issueSeverity}
              onChange={(e) => setIssueSeverity(e.target.value as IssueSeverity)}
              className="h-9 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
              aria-label="Issue severity"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
            <Button type="submit" disabled={!issueTitle.trim()}>
              Log Issue
            </Button>
          </form>

          {project.issues.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-xs text-muted-foreground">
              No bugs or issues reported.
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
              {project.issues.map((issue) => (
                <li
                  key={issue.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-[13px]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Badge
                      variant={
                        issue.severity === "critical" || issue.severity === "high"
                          ? "danger"
                          : issue.severity === "medium"
                            ? "warning"
                            : "default"
                      }
                    >
                      {issue.severity}
                    </Badge>
                    <span className="truncate font-medium text-foreground">
                      {issue.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={issue.status}
                      onChange={(e) =>
                        updateProject(project.id, {
                          issues: project.issues.map((i) =>
                            i.id === issue.id
                              ? { ...i, status: e.target.value as IssueStatus }
                              : i
                          ),
                        })
                      }
                      className="h-7 rounded-md border border-border bg-surface px-2 text-xs text-foreground"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        updateProject(
                          project.id,
                          {
                            issues: project.issues.filter((i) => i.id !== issue.id),
                          },
                          `Removed issue: ${issue.title}`
                        )
                      }
                      className="rounded p-1 text-muted-foreground hover:text-danger cursor-pointer"
                      aria-label={`Remove issue ${issue.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* FUTURE IMPROVEMENTS */}
      {tab === "future" && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addFeature("future", futureTitle, () => setFutureTitle(""));
            }}
            className="flex gap-2"
          >
            <Input
              value={futureTitle}
              onChange={(e) => setFutureTitle(e.target.value)}
              placeholder="Capture a future improvement or idea..."
              className="max-w-lg"
            />
            <Button type="submit" disabled={!futureTitle.trim()}>
              <Plus className="h-3.5 w-3.5" />
              Add Idea
            </Button>
          </form>

          {futureFeatures.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-xs text-muted-foreground">
              No future improvements queued yet.
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
              {futureFeatures.map((f) => (
                <li
                  key={f.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]"
                >
                  <span className="truncate text-foreground">{f.title}</span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        updateProject(
                          project.id,
                          {
                            features: project.features.map((item) =>
                              item.id === f.id ? { ...item, bucket: "remaining" } : item
                            ),
                          },
                          `Moved "${f.title}" into Features`
                        )
                      }
                    >
                      Move to Features
                    </Button>
                    <button
                      type="button"
                      onClick={() =>
                        updateProject(project.id, {
                          features: project.features.filter((item) => item.id !== f.id),
                        })
                      }
                      className="rounded p-1 text-muted-foreground hover:text-danger cursor-pointer"
                      aria-label={`Remove ${f.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* PROJECT NOTES */}
      {tab === "notes" && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-foreground">
              Technical Notes &amp; Decisions
            </h2>
            <span className="text-[11px] text-muted-foreground">
              Changes save automatically
            </span>
          </div>
          <Textarea
            value={project.notes}
            onChange={(e) =>
              updateProject(project.id, { notes: e.target.value })
            }
            placeholder="Write architecture decisions, API contracts, deployment notes, or references..."
            rows={14}
            className="bg-surface p-4 text-[13.5px] leading-relaxed"
          />
        </div>
      )}

      {/* ACTIVITY */}
      {tab === "activity" && (
        <div className="rounded-lg border border-border bg-surface">
          {project.activity.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-muted-foreground">
              No recorded activity yet.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {project.activity.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-4 px-4 py-3 text-[13px]"
                >
                  <span className="text-foreground">{entry.message}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {formatShortDate(entry.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
