"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Archive,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Inbox,
  Plus,
  Rocket,
  RotateCcw,
  Search,
  StickyNote,
  Trash2,
} from "lucide-react";
import {
  convertInboxItem,
  createInboxItem,
  restoreItem,
  softDeleteInboxItem,
  updateInboxItem,
} from "@/lib/storage/local-store";
import { useLocalDb } from "@/lib/storage/use-local-db";
import type { InboxRecord, InboxStatus } from "@/lib/storage/types";
import type { Priority } from "@/types/dayflow";
import { cn, formatShortDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

const PRIORITY_DOT: Record<Priority, string> = {
  low: "bg-zinc-400 dark:bg-zinc-500",
  medium: "bg-foreground/60",
  high: "bg-warning",
  urgent: "bg-danger",
};

export function InboxView() {
  const db = useLocalDb();
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [statusFilter, setStatusFilter] = useState<InboxStatus | "all">("open");
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<InboxRecord | null>(null);

  const folders = useMemo(
    () => db.folders.filter((f) => !f.deleted_at),
    [db.folders]
  );

  const activeItems = useMemo(
    () => db.inbox.filter((i) => !i.deleted_at),
    [db.inbox]
  );

  const counts = useMemo(() => {
    let open = 0;
    let processed = 0;
    let archived = 0;
    for (const item of activeItems) {
      if (item.status === "open") open += 1;
      else if (item.status === "processed") processed += 1;
      else if (item.status === "archived") archived += 1;
    }
    return { open, processed, archived, all: activeItems.length };
  }, [activeItems]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeItems.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [activeItems, statusFilter, search]);

  function handleCapture(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    createInboxItem({ title, description });
    setTitle("");
    setDescription("");
    setShowDetails(false);
    toast.success("Captured to Inbox");
  }

  function handleConvert(
    item: InboxRecord,
    target: "task" | "note" | "project" | "study_topic"
  ) {
    const result = convertInboxItem(item.id, target);
    if (!result) return;
    if (target === "task") {
      toast.success("Converted to Task", {
        action: { label: "Open Tasks", onClick: () => router.push("/tasks") },
      });
    } else if (target === "note") {
      toast.success("Converted to Note", {
        action: {
          label: "Open Note",
          onClick: () => router.push(`/notes/${result.createdId}`),
        },
      });
    } else if (target === "project") {
      toast.success("Converted to Project", {
        action: {
          label: "Open Project",
          onClick: () => router.push(`/projects/${result.createdId}`),
        },
      });
    } else {
      toast.success("Converted to Study Topic", {
        action: {
          label: "Open Studies",
          onClick: () => router.push("/studies"),
        },
      });
    }
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    softDeleteInboxItem(id);
    setDeleteTarget(null);
    toast.success("Moved to Trash", {
      action: { label: "Undo", onClick: () => restoreItem("inbox", id) },
    });
  }

  return (
    <div className="space-y-5">
      {/* Compact Subheader */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[13px] text-muted-foreground">
          Drop raw ideas, links, and reminders here — triage them when you&apos;re ready.
        </p>
        <div className="flex items-center gap-4 text-xs tabular-nums text-muted-foreground">
          <span>
            <strong className="font-semibold text-foreground">{counts.open}</strong> open
          </span>
          <span>
            <strong className="font-semibold text-foreground">{counts.processed}</strong> processed
          </span>
          <span>
            <strong className="font-semibold text-foreground">{counts.archived}</strong> archived
          </span>
        </div>
      </div>

      {/* Sleek Expandable Quick Capture Bar */}
      <form
        onSubmit={handleCapture}
        className="overflow-hidden rounded-lg border border-border bg-surface transition-colors focus-within:border-border-strong"
      >
        <div className="flex items-center gap-2 px-3 py-2.5">
          <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onFocus={() => {
              if (!showDetails && description) setShowDetails(true);
            }}
            placeholder="Capture anything — no folder, priority, or date required..."
            className="min-w-0 flex-1 bg-transparent text-[13.5px] text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
            className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground hover:bg-surface-muted hover:text-foreground cursor-pointer"
            aria-expanded={showDetails}
          >
            {showDetails ? (
              <>
                Hide note
                <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                Add note
                <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
          <Button
            type="submit"
            variant="default"
            size="sm"
            disabled={!title.trim()}
          >
            Capture
          </Button>
        </div>

        {showDetails && (
          <div className="border-t border-border bg-surface-muted/25 px-3 py-2.5">
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional context, link, or rough notes..."
              rows={2}
              className="border-0 bg-transparent px-0 py-0 text-xs shadow-none focus-visible:ring-0"
            />
          </div>
        )}
      </form>

      {/* Toolbar: Segmented Tabs + Search */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex w-fit flex-wrap rounded-md border border-border bg-surface p-0.5">
          {(["open", "processed", "archived", "all"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={cn(
                "rounded-[5px] px-2.5 py-1 text-xs font-medium capitalize transition-colors cursor-pointer",
                statusFilter === tab
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab}{" "}
              <span className="ml-1 tabular-nums opacity-70">{counts[tab]}</span>
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search inbox..."
            className="h-8 w-full pl-8 text-xs sm:w-56"
          />
        </div>
      </div>

      {/* Unified Hairline Triage Queue */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-5 w-5" />}
          title={
            search.trim()
              ? "No matching captures"
              : statusFilter === "open"
                ? "Inbox zero"
                : `No ${statusFilter} items`
          }
          description={
            search.trim()
              ? "Try a different keyword or clear the search box."
              : "Use the capture bar above or the + Add button in the header to jot down an idea instantly."
          }
        />
      ) : (
        <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-3 p-4 transition-colors hover:bg-surface-muted/30"
            >
              {/* Top row: Title, status/converted badge, timestamp, quick actions */}
              <div className="flex flex-col gap-2.5 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "h-2 w-2 shrink-0 rounded-full",
                        PRIORITY_DOT[item.priority]
                      )}
                      title={`${item.priority} priority`}
                    />
                    <h2 className="truncate text-[14px] font-medium text-foreground">
                      {item.title}
                    </h2>
                    {item.status !== "open" && (
                      <Badge
                        variant={
                          item.status === "processed" ? "accent" : "default"
                        }
                      >
                        {item.status}
                      </Badge>
                    )}
                    {item.converted_type && (
                      item.converted_id &&
                      (item.converted_type === "note" ||
                        item.converted_type === "project") ? (
                        <a
                          href={
                            item.converted_type === "note"
                              ? `/notes/${item.converted_id}`
                              : `/projects/${item.converted_id}`
                          }
                          className="inline-flex items-center rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent-foreground hover:underline"
                        >
                          Converted to {item.converted_type.replaceAll("_", " ")}
                        </a>
                      ) : (
                        <Badge variant="accent">
                          Converted to {item.converted_type.replaceAll("_", " ")}
                        </Badge>
                      )
                    )}
                  </div>
                  {item.description && (
                    <p className="pl-4 text-xs leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1 pl-4 lg:pl-0">
                  <span className="mr-2 text-[11px] tabular-nums text-muted-foreground">
                    {formatShortDate(item.created_at)}
                  </span>
                  {item.status === "open" ? (
                    <>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => {
                          updateInboxItem(item.id, { status: "processed" });
                          toast.success("Marked processed");
                        }}
                        aria-label="Mark processed"
                        title="Mark processed"
                        className="text-muted-foreground hover:text-accent"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => {
                          updateInboxItem(item.id, { status: "archived" });
                          toast.success("Archived");
                        }}
                        aria-label="Archive"
                        title="Archive"
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <Archive className="h-4 w-4" />
                      </Button>
                    </>
                  ) : !item.converted_id ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => updateInboxItem(item.id, { status: "open" })}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reopen
                    </Button>
                  ) : null}
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => setDeleteTarget(item)}
                    aria-label={`Delete ${item.title}`}
                    className="text-muted-foreground hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {/* Bottom row: Triage metadata + Convert actions */}
              <div className="flex flex-col gap-2 pl-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={item.priority}
                    onChange={(e) =>
                      updateInboxItem(item.id, {
                        priority: e.target.value as Priority,
                      })
                    }
                    className="h-7 rounded-md border border-border bg-surface px-2 text-[11px] text-muted-foreground hover:border-border-strong hover:text-foreground"
                    aria-label="Priority"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>

                  <select
                    value={item.folder_id ?? ""}
                    onChange={(e) =>
                      updateInboxItem(item.id, {
                        folder_id: e.target.value || null,
                      })
                    }
                    className="h-7 rounded-md border border-border bg-surface px-2 text-[11px] text-muted-foreground hover:border-border-strong hover:text-foreground"
                    aria-label="Assign folder"
                  >
                    <option value="">No folder</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="date"
                    value={item.due_date ?? ""}
                    onChange={(e) =>
                      updateInboxItem(item.id, {
                        due_date: e.target.value || null,
                      })
                    }
                    className="h-7 rounded-md border border-border bg-surface px-2 text-[11px] text-muted-foreground hover:border-border-strong hover:text-foreground"
                    aria-label="Deadline"
                  />
                </div>

                {item.status === "open" && !item.converted_id && (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="mr-1 text-[10.5px] font-medium text-muted-foreground">
                      Move to:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleConvert(item, "task")}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2 text-[11px] font-medium text-foreground transition-colors hover:bg-surface-muted cursor-pointer"
                    >
                      <CheckSquare className="h-3 w-3 text-muted-foreground" />
                      Task
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConvert(item, "note")}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2 text-[11px] font-medium text-foreground transition-colors hover:bg-surface-muted cursor-pointer"
                    >
                      <StickyNote className="h-3 w-3 text-muted-foreground" />
                      Note
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConvert(item, "project")}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2 text-[11px] font-medium text-foreground transition-colors hover:bg-surface-muted cursor-pointer"
                    >
                      <Rocket className="h-3 w-3 text-muted-foreground" />
                      Project
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConvert(item, "study_topic")}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2 text-[11px] font-medium text-foreground transition-colors hover:bg-surface-muted cursor-pointer"
                    >
                      <BookOpen className="h-3 w-3 text-muted-foreground" />
                      Study
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.title ?? ""}"?`}
        description="This item will move to Trash where you can restore it anytime."
        confirmLabel="Move to Trash"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
