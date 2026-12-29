"use client";

import { useMemo, useState } from "react";
import {
  Trash2,
  RotateCcw,
  CheckSquare,
  StickyNote,
  Folder,
  Inbox,
  Rocket,
  Trophy,
  BookOpen,
  FileText,
  Bookmark,
  CalendarDays,
} from "lucide-react";
import {
  permanentlyDeleteItem,
  restoreItem,
  type TrashEntityType,
} from "@/lib/storage/local-store";
import { notifySuccess } from "@/lib/storage/settings-store";
import { useLocalDb } from "@/lib/storage/use-local-db";
import { cn, formatShortDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

interface TrashRow {
  type: TrashEntityType;
  id: string;
  title: string;
  deletedAt: string;
}

const TYPE_META: Record<
  TrashEntityType,
  { label: string; icon: typeof Trash2 }
> = {
  task: { label: "Task", icon: CheckSquare },
  note: { label: "Note", icon: StickyNote },
  folder: { label: "Folder", icon: Folder },
  inbox: { label: "Inbox", icon: Inbox },
  project: { label: "Project", icon: Rocket },
  subject: { label: "Subject", icon: BookOpen },
  chapter: { label: "Chapter", icon: FileText },
  study_topic: { label: "Topic", icon: Bookmark },
  calendar_event: { label: "Event", icon: CalendarDays },
  hackathon: { label: "Hackathon", icon: Trophy },
};

const FILTER_TABS: Array<{ id: TrashEntityType | "all"; label: string }> = [
  { id: "all", label: "All" },
  { id: "task", label: "Tasks" },
  { id: "note", label: "Notes" },
  { id: "project", label: "Projects" },
  { id: "hackathon", label: "Hackathons" },
  { id: "folder", label: "Folders" },
  { id: "inbox", label: "Inbox" },
  { id: "subject", label: "Subjects" },
  { id: "chapter", label: "Chapters" },
  { id: "study_topic", label: "Topics" },
  { id: "calendar_event", label: "Events" },
];

export function TrashView() {
  const db = useLocalDb();
  const [filter, setFilter] = useState<TrashEntityType | "all">("all");
  const [purgeTarget, setPurgeTarget] = useState<TrashRow | null>(null);

  const items = useMemo<TrashRow[]>(() => {
    const rows: TrashRow[] = [];
    for (const t of db.tasks) {
      if (t.deleted_at) rows.push({ type: "task", id: t.id, title: t.title, deletedAt: t.deleted_at });
    }
    for (const n of db.notes) {
      if (n.deleted_at) rows.push({ type: "note", id: n.id, title: n.title || "Untitled note", deletedAt: n.deleted_at });
    }
    for (const f of db.folders) {
      if (f.deleted_at) rows.push({ type: "folder", id: f.id, title: f.name, deletedAt: f.deleted_at });
    }
    for (const i of db.inbox) {
      if (i.deleted_at) rows.push({ type: "inbox", id: i.id, title: i.title, deletedAt: i.deleted_at });
    }
    for (const p of db.projects) {
      if (p.deleted_at) rows.push({ type: "project", id: p.id, title: p.name, deletedAt: p.deleted_at });
    }
    for (const s of db.subjects) {
      if (s.deleted_at) rows.push({ type: "subject", id: s.id, title: s.name, deletedAt: s.deleted_at });
    }
    for (const c of db.chapters) {
      if (c.deleted_at) rows.push({ type: "chapter", id: c.id, title: c.title, deletedAt: c.deleted_at });
    }
    for (const st of db.study_topics) {
      if (st.deleted_at) rows.push({ type: "study_topic", id: st.id, title: st.title, deletedAt: st.deleted_at });
    }
    for (const e of db.calendar_events) {
      if (e.deleted_at) rows.push({ type: "calendar_event", id: e.id, title: e.title, deletedAt: e.deleted_at });
    }
    for (const h of db.hackathons) {
      if (h.deleted_at) rows.push({ type: "hackathon", id: h.id, title: h.name, deletedAt: h.deleted_at });
    }
    return rows.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
  }, [db]);

  const filtered = useMemo(
    () => (filter === "all" ? items : items.filter((r) => r.type === filter)),
    [items, filter]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5">
        {FILTER_TABS.map((tab) => {
          const count =
            tab.id === "all"
              ? items.length
              : items.filter((i) => i.type === tab.id).length;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={cn(
                "rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                filter === tab.id
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-surface text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label} <span className="ml-1 tabular-nums opacity-75">{count}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Trash2 className="h-5 w-5" />}
          title={
            items.length === 0
              ? "Trash is empty"
              : `No deleted ${FILTER_TABS.find((t) => t.id === filter)?.label.toLowerCase() ?? "items"}`
          }
          description={
            items.length === 0
              ? "Deleted tasks, notes, projects, folders, inbox items, study items, and calendar events stay here safely so you can restore them anytime."
              : "Switch back to All to view other deleted items."
          }
        />
      ) : (
        <Card className="divide-y divide-border overflow-hidden">
          {filtered.map((row) => {
            const Icon = TYPE_META[row.type].icon;
            return (
              <div
                key={`${row.type}-${row.id}`}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {row.title}
                    </p>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                      <Badge>{TYPE_META[row.type].label}</Badge>
                      <span>Deleted {formatShortDate(row.deletedAt)}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      restoreItem(row.type, row.id);
                      notifySuccess(`Restored "${row.title}"`);
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setPurgeTarget(row)}
                    className="text-danger hover:bg-danger-soft hover:text-danger"
                  >
                    Delete forever
                  </Button>
                </div>
              </div>
            );
          })}
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(purgeTarget)}
        title={`Permanently delete "${purgeTarget?.title ?? ""}"?`}
        description="This action cannot be undone."
        confirmLabel="Delete forever"
        onConfirm={() => {
          if (!purgeTarget) return;
          permanentlyDeleteItem(purgeTarget.type, purgeTarget.id);
          notifySuccess("Permanently deleted");
          setPurgeTarget(null);
        }}
        onCancel={() => setPurgeTarget(null)}
      />
    </div>
  );
}
