"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertCircle,
  CalendarDays,
  Check,
  CheckSquare,
  Columns3,
  GripVertical,
  LayoutList,
  Plus,
  Rocket,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { Priority, TaskStatus } from "@/types/dayflow";
import {
  createId,
  createTask,
  restoreItem,
  softDeleteTask,
  updateTask,
} from "@/lib/storage/local-store";
import { useLocalDb } from "@/lib/storage/use-local-db";
import { notifySuccess, useAppSettings } from "@/lib/storage/settings-store";
import type { TaskRecord } from "@/lib/storage/types";
import { cn, formatShortDate, toLocalIsoDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

type SortMode = "newest" | "due" | "priority";

const STATUS_COLUMNS: Array<{ id: TaskStatus; label: string; dot: string }> = [
  { id: "not_started", label: "Not Started", dot: "bg-border-strong" },
  { id: "in_progress", label: "In Progress", dot: "bg-foreground/75" },
  { id: "pending", label: "Pending", dot: "bg-warning" },
  { id: "completed", label: "Completed", dot: "bg-accent" },
];

const PRIORITY_DOT: Record<Priority, string> = {
  low: "bg-zinc-400 dark:bg-zinc-500",
  medium: "bg-foreground/60",
  high: "bg-warning",
  urgent: "bg-danger",
};

const PRIORITY_RANK: Record<Priority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

function isOverdue(task: TaskRecord, today: string): boolean {
  return (
    task.status !== "completed" &&
    Boolean(task.due_date && task.due_date < today)
  );
}

function KanbanCard({
  task,
  today,
  projectName,
  onSelect,
  onToggleComplete,
}: {
  task: TaskRecord;
  today: string;
  projectName?: string;
  onSelect: (t: TaskRecord) => void;
  onToggleComplete: (t: TaskRecord) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: task.id,
      data: { status: task.status },
    });

  const style = {
    transform: CSS.Translate.toString(transform),
  };

  const overdue = isOverdue(task, today);
  const doneSubs = task.subtasks.filter((s) => s.is_completed).length;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "rounded-lg border border-border bg-surface p-3 shadow-[var(--shadow-subtle)] transition-colors hover:border-border-strong",
        isDragging && "z-30 opacity-90 shadow-[var(--shadow-popover)]"
      )}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          {...listeners}
          {...attributes}
          className="mt-0.5 cursor-grab text-muted-foreground/50 hover:text-foreground active:cursor-grabbing"
          aria-label="Drag task"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onToggleComplete(task)}
          className={cn(
            "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer",
            task.status === "completed"
              ? "border-accent bg-accent text-white dark:text-[#0e0e0f]"
              : "border-border-strong hover:border-accent"
          )}
          aria-label={`Mark ${task.title} as ${
            task.status === "completed" ? "incomplete" : "complete"
          }`}
        >
          {task.status === "completed" && (
            <Check className="h-2.5 w-2.5 stroke-[3]" />
          )}
        </button>
        <button
          type="button"
          onClick={() => onSelect(task)}
          className="min-w-0 flex-1 text-left cursor-pointer"
        >
          <p
            className={cn(
              "text-[13px] font-medium leading-snug text-foreground",
              task.status === "completed" &&
                "text-muted-foreground"
            )}
          >
            {task.title}
          </p>
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2 pl-6 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1 capitalize">
          <span
            className={cn("h-1.5 w-1.5 rounded-full", PRIORITY_DOT[task.priority])}
          />
          {task.priority}
        </span>

        {task.due_date && (
          <span
            className={cn(
              "inline-flex items-center gap-1 tabular-nums",
              overdue && "font-medium text-danger"
            )}
          >
            {overdue ? (
              <AlertCircle className="h-3 w-3" />
            ) : (
              <CalendarDays className="h-3 w-3" />
            )}
            {formatShortDate(task.due_date)}
          </span>
        )}

        {task.subtasks.length > 0 && (
          <span className="tabular-nums">
            {doneSubs}/{task.subtasks.length}
          </span>
        )}

        {projectName && (
          <span className="inline-flex min-w-0 max-w-full items-center gap-1 truncate">
            <Rocket className="h-2.5 w-2.5 shrink-0" />
            <span className="truncate">{projectName}</span>
          </span>
        )}
      </div>
    </div>
  );
}

function KanbanColumn({
  id,
  label,
  dot,
  tasks,
  today,
  projectMap,
  onSelect,
  onToggleComplete,
}: {
  id: TaskStatus;
  label: string;
  dot: string;
  tasks: TaskRecord[];
  today: string;
  projectMap: Map<string, string>;
  onSelect: (t: TaskRecord) => void;
  onToggleComplete: (t: TaskRecord) => void;
}) {
  const { isOver, setNodeRef } = useDroppable({ id });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex min-h-[300px] flex-col rounded-lg border border-border bg-surface-muted/35 p-2.5 transition-colors",
        isOver && "border-accent bg-accent-soft/35"
      )}
    >
      <div className="mb-2.5 flex items-center justify-between px-1">
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
          <span className={cn("h-2 w-2 rounded-full", dot)} />
          {label}
        </span>
        <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
          {tasks.length}
        </span>
      </div>
      <div className="flex-1 space-y-2">
        {tasks.map((task) => (
          <KanbanCard
            key={task.id}
            task={task}
            today={today}
            projectName={
              task.project_id ? projectMap.get(task.project_id) : undefined
            }
            onSelect={onSelect}
            onToggleComplete={onToggleComplete}
          />
        ))}
        {tasks.length === 0 && (
          <div className="rounded-md border border-dashed border-border/80 px-3 py-8 text-center text-[11px] text-muted-foreground">
            Drop tasks here
          </div>
        )}
      </div>
    </div>
  );
}

export function TasksView() {
  const db = useLocalDb();
  const appSettings = useAppSettings();
  const today = useMemo(() => toLocalIsoDate(), []);

  const [viewOverride, setViewOverride] = useState<"list" | "kanban" | null>(null);
  const view = viewOverride ?? appSettings.defaultTaskView;
  const setView = (next: "list" | "kanban") => setViewOverride(next);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterPriority, setFilterPriority] = useState<string>("all");
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TaskRecord | null>(null);

  // Quick Add state
  const [quickTitle, setQuickTitle] = useState("");
  const [quickPriorityOverride, setQuickPriorityOverride] = useState<Priority | null>(null);
  const quickPriority = quickPriorityOverride ?? appSettings.defaultTaskPriority;
  const setQuickPriority = (next: Priority) => setQuickPriorityOverride(next);
  const [quickDue, setQuickDue] = useState("");

  // Subtask input inside detail drawer
  const [newSubtask, setNewSubtask] = useState("");

  // Reset subtask draft on drawer close/open & support Escape.
  useEffect(() => {
    if (!selectedId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedId(null);
        setNewSubtask("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedId]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor)
  );

  const activeTasks = useMemo(
    () => db.tasks.filter((t) => !t.deleted_at),
    [db.tasks]
  );

  const folders = useMemo(
    () => db.folders.filter((f) => !f.deleted_at),
    [db.folders]
  );

  const projects = useMemo(
    () => db.projects.filter((p) => !p.deleted_at),
    [db.projects]
  );

  const projectMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of projects) m.set(p.id, p.name);
    return m;
  }, [projects]);

  const folderMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const f of folders) m.set(f.id, f.name);
    return m;
  }, [folders]);

  const stats = useMemo(() => {
    const total = activeTasks.length;
    const completed = activeTasks.filter((t) => t.status === "completed").length;
    const inProgress = activeTasks.filter((t) => t.status === "in_progress").length;
    const overdue = activeTasks.filter((t) => isOverdue(t, today)).length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, inProgress, overdue, pct };
  }, [activeTasks, today]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = activeTasks.filter((t) => {
      if (filterStatus === "overdue") {
        if (!isOverdue(t, today)) return false;
      } else if (filterStatus !== "all" && t.status !== filterStatus) {
        return false;
      }
      if (filterPriority !== "all" && t.priority !== filterPriority) {
        return false;
      }
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !t.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortMode === "priority") {
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      }
      if (sortMode === "due") {
        if (!a.due_date && !b.due_date) return 0;
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return a.due_date.localeCompare(b.due_date);
      }
      return b.created_at.localeCompare(a.created_at);
    });
  }, [activeTasks, search, filterStatus, filterPriority, sortMode, today]);

  const selectedTask = activeTasks.find((t) => t.id === selectedId) ?? null;

  function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    createTask({
      title: quickTitle,
      priority: quickPriority,
      due_date: quickDue || null,
    });
    setQuickTitle("");
    setQuickDue("");
    toast.success("Task added");
  }

  function toggleComplete(task: TaskRecord) {
    const nextStatus: TaskStatus =
      task.status === "completed" ? "not_started" : "completed";
    updateTask(task.id, { status: nextStatus });
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const taskId = String(active.id);
    const nextStatus = String(over.id) as TaskStatus;
    if (!STATUS_COLUMNS.some((c) => c.id === nextStatus)) return;
    const existing = activeTasks.find((t) => t.id === taskId);
    if (!existing || existing.status === nextStatus) return;
    updateTask(taskId, { status: nextStatus });
  }

  function handleAddSubtask(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTask || !newSubtask.trim()) return;
    updateTask(selectedTask.id, {
      subtasks: [
        ...selectedTask.subtasks,
        { id: createId(), title: newSubtask.trim(), is_completed: false },
      ],
    });
    setNewSubtask("");
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    softDeleteTask(id);
    if (selectedId === id) setSelectedId(null);
    setDeleteTarget(null);
    notifySuccess("Task moved to Trash", {
      action: { label: "Undo", onClick: () => restoreItem("task", id) },
    });
  }

  return (
    <div className="space-y-5">
      {/* Compact 4-Metric Strip */}
      <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Total Tasks
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-foreground">
            {stats.total}
          </p>
          <p className="mt-1.5 text-[11px] tabular-nums text-muted-foreground">
            {stats.total - stats.completed} remaining
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            In Progress
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-foreground">
            {stats.inProgress}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Active right now
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Overdue
          </p>
          <p
            className={cn(
              "mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums",
              stats.overdue > 0 ? "text-danger" : "text-foreground"
            )}
          >
            {stats.overdue}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {stats.overdue === 0 ? "On track" : "Past due date"}
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Completed
          </p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tracking-[-0.02em] tabular-nums text-foreground">
              {stats.completed}
            </span>
            {stats.total > 0 && (
              <span className="text-xs tabular-nums text-muted-foreground">
                {stats.pct}%
              </span>
            )}
          </div>
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300"
              style={{ width: `${stats.pct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Unified Command-Style Quick Add Bar */}
      <form
        onSubmit={handleQuickAdd}
        className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-2.5 transition-colors focus-within:border-border-strong sm:flex-row sm:items-center"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 px-1">
          <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Add a task and press Enter..."
            className="min-w-0 flex-1 bg-transparent text-[13.5px] text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
          <select
            value={quickPriority}
            onChange={(e) => setQuickPriority(e.target.value as Priority)}
            className="h-8 rounded-md border border-border bg-surface px-2 text-xs text-muted-foreground hover:border-border-strong hover:text-foreground"
            aria-label="Priority"
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
          <input
            type="date"
            value={quickDue}
            onChange={(e) => setQuickDue(e.target.value)}
            className="h-8 rounded-md border border-border bg-surface px-2 text-xs text-muted-foreground hover:border-border-strong hover:text-foreground"
            aria-label="Due date"
          />
          <Button
            type="submit"
            variant="default"
            size="sm"
            disabled={!quickTitle.trim()}
          >
            Add Task
          </Button>
        </div>
      </form>

      {/* Toolbar: Search, Filters, Sort, View Switch */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="h-8 w-48 pl-8 text-xs"
            />
          </div>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
            aria-label="Filter status"
          >
            <option value="all">All statuses</option>
            <option value="not_started">Not Started</option>
            <option value="in_progress">In Progress</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
            <option value="overdue">Overdue</option>
          </select>
          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
            aria-label="Filter priority"
          >
            <option value="all">All priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
            aria-label="Sort tasks"
          >
            <option value="newest">Sort: Newest</option>
            <option value="due">Sort: Due date</option>
            <option value="priority">Sort: Priority</option>
          </select>
        </div>

        <div className="flex w-fit rounded-md border border-border bg-surface p-0.5">
          <button
            type="button"
            onClick={() => setView("list")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
              view === "list"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <LayoutList className="h-3.5 w-3.5" />
            List
          </button>
          <button
            type="button"
            onClick={() => setView("kanban")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
              view === "kanban"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Columns3 className="h-3.5 w-3.5" />
            Board
          </button>
        </div>
      </div>

      {/* Main Content */}
      {activeTasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-5 w-5" />}
          title="No tasks yet"
          description="Add your first task above to start organizing your day in List or Board view."
        />
      ) : view === "list" ? (
        <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
          {filteredTasks.length === 0 ? (
            <div className="p-10 text-center text-xs text-muted-foreground">
              No tasks match your current filters.
            </div>
          ) : (
            filteredTasks.map((task) => {
              const overdue = isOverdue(task, today);
              const doneSubs = task.subtasks.filter((s) => s.is_completed).length;
              const projName = task.project_id
                ? projectMap.get(task.project_id)
                : undefined;
              const foldName = task.folder_id
                ? folderMap.get(task.folder_id)
                : undefined;
              const statusDot =
                STATUS_COLUMNS.find((c) => c.id === task.status)?.dot ??
                "bg-border-strong";

              return (
                <div
                  key={task.id}
                  className="group flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-surface-muted/35"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => toggleComplete(task)}
                      className={cn(
                        "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer",
                        task.status === "completed"
                          ? "border-accent bg-accent text-white dark:text-[#0e0e0f]"
                          : "border-border-strong hover:border-accent"
                      )}
                      aria-label={`Toggle ${task.title}`}
                    >
                      {task.status === "completed" && (
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedId(task.id)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p
                        className={cn(
                          "truncate text-[13.5px] font-medium text-foreground",
                          task.status === "completed" &&
                            "text-muted-foreground"
                        )}
                      >
                        {task.title}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2.5 text-[11px] text-muted-foreground">
                        {projName && (
                          <span className="inline-flex items-center gap-1">
                            <Rocket className="h-2.5 w-2.5" />
                            {projName}
                          </span>
                        )}
                        {!projName && foldName && <span>{foldName}</span>}
                        {task.due_date && (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 tabular-nums",
                              overdue && "font-medium text-danger"
                            )}
                          >
                            {overdue ? (
                              <AlertCircle className="h-3 w-3" />
                            ) : (
                              <CalendarDays className="h-3 w-3" />
                            )}
                            {formatShortDate(task.due_date)}
                          </span>
                        )}
                        {task.subtasks.length > 0 && (
                          <span className="tabular-nums">
                            {doneSubs}/{task.subtasks.length} subtasks
                          </span>
                        )}
                      </div>
                    </button>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <span className="hidden items-center gap-1.5 text-[11px] capitalize text-muted-foreground sm:inline-flex">
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          PRIORITY_DOT[task.priority]
                        )}
                      />
                      {task.priority}
                    </span>

                    <span className="hidden items-center gap-1.5 rounded-md border border-border px-2 py-0.5 text-[11px] capitalize text-muted-foreground md:inline-flex">
                      <span className={cn("h-1.5 w-1.5 rounded-full", statusDot)} />
                      {task.status.replaceAll("_", " ")}
                    </span>

                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setDeleteTarget(task)}
                      aria-label={`Delete ${task.title}`}
                      className="text-muted-foreground hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {activeTasks.length > 0 && filteredTasks.length === 0 && (
            <p className="rounded-lg border border-dashed border-border bg-surface px-4 py-3 text-center text-xs text-muted-foreground">
              No tasks match your current search or filters.
            </p>
          )}
          <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
              {STATUS_COLUMNS.map((col) => (
                <KanbanColumn
                  key={col.id}
                  id={col.id}
                  label={col.label}
                  dot={col.dot}
                  today={today}
                  projectMap={projectMap}
                  tasks={filteredTasks.filter((t) => t.status === col.id)}
                  onSelect={(t) => setSelectedId(t.id)}
                  onToggleComplete={toggleComplete}
                />
              ))}
            </div>
          </DndContext>
        </div>
      )}

      {/* Task Detail Slide-Over Drawer */}
      {selectedTask && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45"
          role="dialog"
          aria-modal="true"
          aria-label="Task details"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedId(null);
          }}
        >
          <div className="flex h-full w-full max-w-md flex-col border-l border-border bg-surface-elevated shadow-[var(--shadow-popover)]">
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <button
                type="button"
                onClick={() => toggleComplete(selectedTask)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                  selectedTask.status === "completed"
                    ? "border-accent bg-accent text-white dark:text-[#0e0e0f]"
                    : "border-border bg-surface text-foreground hover:bg-surface-muted"
                )}
              >
                <Check className="h-3.5 w-3.5" />
                {selectedTask.status === "completed"
                  ? "Completed"
                  : "Mark complete"}
              </button>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setDeleteTarget(selectedTask)}
                  aria-label="Delete task"
                  className="text-muted-foreground hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setSelectedId(null)}
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              <div>
                <Input
                  value={selectedTask.title}
                  onChange={(e) =>
                    updateTask(selectedTask.id, { title: e.target.value })
                  }
                  onBlur={(e) => {
                    const trimmed = e.target.value.trim();
                    if (trimmed && trimmed !== e.target.value) {
                      updateTask(selectedTask.id, { title: trimmed });
                    }
                  }}
                  aria-label="Task title"
                  className="h-10 border-transparent bg-transparent px-0 text-base font-semibold shadow-none hover:border-border focus-visible:border-border focus-visible:px-2.5"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Status
                  </label>
                  <select
                    value={selectedTask.status}
                    onChange={(e) =>
                      updateTask(selectedTask.id, {
                        status: e.target.value as TaskStatus,
                      })
                    }
                    className="h-9 w-full rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
                  >
                    {STATUS_COLUMNS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Priority
                  </label>
                  <select
                    value={selectedTask.priority}
                    onChange={(e) =>
                      updateTask(selectedTask.id, {
                        priority: e.target.value as Priority,
                      })
                    }
                    className="h-9 w-full rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Due Date
                  </label>
                  <Input
                    type="date"
                    value={selectedTask.due_date ?? ""}
                    onChange={(e) =>
                      updateTask(selectedTask.id, {
                        due_date: e.target.value || null,
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Folder
                  </label>
                  <select
                    value={selectedTask.folder_id ?? ""}
                    onChange={(e) =>
                      updateTask(selectedTask.id, {
                        folder_id: e.target.value || null,
                      })
                    }
                    className="h-9 w-full rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
                  >
                    <option value="">None</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2 space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Project
                  </label>
                  <select
                    value={selectedTask.project_id ?? ""}
                    onChange={(e) =>
                      updateTask(selectedTask.id, {
                        project_id: e.target.value || null,
                      })
                    }
                    className="h-9 w-full rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
                  >
                    <option value="">No project linked</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground">
                  Description
                </label>
                <Textarea
                  value={selectedTask.description}
                  onChange={(e) =>
                    updateTask(selectedTask.id, { description: e.target.value })
                  }
                  placeholder="Add task details..."
                  rows={3}
                />
              </div>

              <div className="space-y-2 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-foreground">
                    Subtasks
                  </label>
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    {selectedTask.subtasks.filter((s) => s.is_completed).length}/
                    {selectedTask.subtasks.length} done
                  </span>
                </div>
                <ul className="space-y-1.5">
                  {selectedTask.subtasks.map((sub) => (
                    <li
                      key={sub.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface px-2.5 py-2"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          updateTask(selectedTask.id, {
                            subtasks: selectedTask.subtasks.map((s) =>
                              s.id === sub.id
                                ? { ...s, is_completed: !s.is_completed }
                                : s
                            ),
                          })
                        }
                        className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs cursor-pointer"
                      >
                        <span
                          className={cn(
                            "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                            sub.is_completed
                              ? "border-accent bg-accent text-white dark:text-[#0e0e0f]"
                              : "border-border-strong"
                          )}
                        >
                          {sub.is_completed && (
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          )}
                        </span>
                        <span
                          className={cn(
                            "truncate",
                            sub.is_completed &&
                              "text-muted-foreground"
                          )}
                        >
                          {sub.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateTask(selectedTask.id, {
                            subtasks: selectedTask.subtasks.filter(
                              (s) => s.id !== sub.id
                            ),
                          })
                        }
                        className="text-muted-foreground hover:text-danger cursor-pointer"
                        aria-label="Remove subtask"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
                <form onSubmit={handleAddSubtask} className="flex gap-2">
                  <Input
                    value={newSubtask}
                    onChange={(e) => setNewSubtask(e.target.value)}
                    placeholder="Add subtask..."
                    className="h-8 text-xs"
                  />
                  <Button type="submit" size="sm" variant="outline">
                    Add
                  </Button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.title ?? ""}"?`}
        description="This task will move to Trash where you can restore it anytime."
        confirmLabel="Move to Trash"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
