"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Rocket,
  Plus,
  Search,
  CalendarDays,
  Trash2,
  X,
  ExternalLink,
} from "lucide-react";
import {
  createProject,
  getProjectProgressBreakdown,
  restoreItem,
  softDeleteProject,
} from "@/lib/storage/local-store";
import { useLocalDb } from "@/lib/storage/use-local-db";
import { PROJECT_STATUSES, type ProjectRecord } from "@/lib/storage/types";
import type { ProjectStatus } from "@/types/dayflow";
import { formatShortDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/shared/progress-bar";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

export function ProjectsView() {
  const db = useLocalDb();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectRecord | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [goals, setGoals] = useState("");
  const [techInput, setTechInput] = useState("");
  const [startDate, setStartDate] = useState("");
  const [deadline, setDeadline] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("planning");
  const [liveUrl, setLiveUrl] = useState("");
  const [docsUrl, setDocsUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");

  const activeProjects = useMemo(
    () => db.projects.filter((p) => !p.deleted_at),
    [db.projects]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeProjects.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.description.toLowerCase().includes(q) &&
        !p.tech_stack.some((t) => t.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [activeProjects, search, statusFilter]);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter a project name.");
      return;
    }
    if (startDate && deadline && deadline < startDate) {
      toast.error("Deadline cannot be earlier than start date.");
      return;
    }
    const created = createProject({
      name,
      description,
      goals,
      tech_stack: techInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      start_date: startDate || null,
      deadline: deadline || null,
      status,
      github_url: githubUrl,
      live_url: liveUrl,
      docs_url: docsUrl,
    });
    setModalOpen(false);
    setName("");
    setDescription("");
    setGoals("");
    setTechInput("");
    setStartDate("");
    setDeadline("");
    setGithubUrl("");
    setLiveUrl("");
    setDocsUrl("");
    toast.success("Project created");
    router.push(`/projects/${created.id}`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects..."
              className="h-8 w-52 pl-8 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground"
          >
            <option value="all">All statuses</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <Button
          variant="accent"
          size="sm"
          onClick={() => setModalOpen(true)}
        >
          <Plus className="h-3.5 w-3.5" />
          New Project
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Rocket className="h-5 w-5" />}
          title="No projects yet"
          description="Give every project its own dedicated workspace for features, bugs, tasks, milestones, and technical notes."
          action={
            <Button
              variant="accent"
              size="sm"
              onClick={() => setModalOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              Create First Project
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => {
            const progress = getProjectProgressBreakdown(project, db.tasks);
            const pct = progress.pct;
            const statusLabel = project.status.replaceAll("_", " ");
            const openIssues = project.issues.filter(
              (i) => i.status === "open" || i.status === "in_progress"
            ).length;
            return (
              <Card
                key={project.id}
                className="flex flex-col justify-between p-4 transition-shadow hover:shadow-md"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/projects/${project.id}`}
                      className="min-w-0 flex-1"
                    >
                      <h3 className="truncate text-sm font-semibold text-foreground hover:underline">
                        {project.name}
                      </h3>
                    </Link>
                    <Badge variant="info">
                      {project.status.replaceAll("_", " ")}
                    </Badge>
                  </div>

                  {project.description && (
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {project.description}
                    </p>
                  )}

                  {project.tech_stack.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {project.tech_stack.slice(0, 4).map((tech) => (
                        <span
                          key={tech}
                          className="rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span
                        className="text-muted-foreground"
                        title={
                          progress.source === "status"
                            ? `Based on project status (${statusLabel})`
                            : progress.source === "items"
                              ? `Based on ${progress.done}/${progress.total} completed items`
                              : "Manual progress override"
                        }
                      >
                        Progress ({project.progress_mode})
                      </span>
                      <span className="font-semibold tabular-nums text-foreground">
                        {pct}%
                      </span>
                    </div>
                    <ProgressBar value={pct} label={`${project.name} progress`} />
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border pt-2.5 text-[11px] text-muted-foreground">
                  <div className="flex flex-wrap items-center gap-3">
                    {project.start_date && (
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="h-3 w-3" />
                        Started {formatShortDate(project.start_date)}
                      </span>
                    )}
                    {project.deadline && (
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="h-3 w-3" />
                        Due {formatShortDate(project.deadline)}
                      </span>
                    )}
                    {openIssues > 0 && (
                      <span className="text-danger">{openIssues} open bugs</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Link
                      href={`/projects/${project.id}`}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-foreground hover:bg-surface-muted"
                    >
                      Open
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(project)}
                      className="rounded p-1 hover:bg-danger-soft hover:text-danger cursor-pointer"
                      aria-label={`Delete ${project.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* New Project Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 "
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg space-y-3 rounded-xl border border-border bg-surface p-5 shadow-[var(--shadow-popover)]"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">
                Create New Project
              </h3>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setModalOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <Input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Project name (e.g., AI Stock Analyst)"
            />
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description..."
              rows={2}
            />
            <Input
              value={goals}
              onChange={(e) => setGoals(e.target.value)}
              placeholder="Project goals (optional)"
            />
            <Input
              value={techInput}
              onChange={(e) => setTechInput(e.target.value)}
              placeholder="Technologies (comma-separated, e.g., Next.js, Neon, Tailwind)"
            />
            <div className="space-y-2">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                  className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground"
                >
                  {PROJECT_STATUSES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Start date
                  </label>
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    aria-label="Start date"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Deadline (optional)
                  </label>
                  <Input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    aria-label="Deadline"
                  />
                </div>
              </div>
            </div>
            <Input
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="GitHub repository URL (optional)"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                value={liveUrl}
                onChange={(e) => setLiveUrl(e.target.value)}
                placeholder="Live demo URL (optional)"
              />
              <Input
                value={docsUrl}
                onChange={(e) => setDocsUrl(e.target.value)}
                placeholder="Docs URL (optional)"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="accent" size="sm">
                Create Project
              </Button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.name ?? ""}"?`}
        description="This project will move to Trash where you can restore it anytime."
        confirmLabel="Move to Trash"
        onConfirm={() => {
          if (!deleteTarget) return;
          const id = deleteTarget.id;
          softDeleteProject(id);
          setDeleteTarget(null);
          toast.success("Project moved to Trash", {
            action: { label: "Undo", onClick: () => restoreItem("project", id) },
          });
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
