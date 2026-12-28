"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  StickyNote,
  Plus,
  Search,
  Pin,
  Archive,
  Trash2,
  CheckSquare,
  Square,
  RotateCcw,
} from "lucide-react";
import {
  createId,
  createNote,
  createTask,
  restoreItem,
  softDeleteNote,
  updateNote,
} from "@/lib/storage/local-store";
import { notifySuccess } from "@/lib/storage/settings-store";
import { useLocalDb } from "@/lib/storage/use-local-db";
import { NOTE_COLOR_CLASSES, type NoteRecord } from "@/lib/storage/types";
import { cn, formatShortDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

export function NotesView() {
  const db = useLocalDb();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<NoteRecord | null>(null);

  const activeNotes = useMemo(
    () =>
      db.notes.filter(
        (n) => !n.deleted_at && n.is_archived === showArchived
      ),
    [db.notes, showArchived]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? activeNotes.filter(
          (n) =>
            n.title.toLowerCase().includes(q) ||
            n.content.toLowerCase().includes(q) ||
            n.labels.some((l) => l.toLowerCase().includes(q))
        )
      : activeNotes;
    return [...list].sort((a, b) => {
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
      return b.updated_at.localeCompare(a.updated_at);
    });
  }, [activeNotes, search]);

  const pinned = filtered.filter((n) => n.is_pinned);
  const others = filtered.filter((n) => !n.is_pinned);

  function handleCreateNote() {
    const note = createNote({ title: "", content: "" });
    router.push(`/notes/${note.id}`);
  }

  function handleConvertToTask(note: NoteRecord) {
    createTask({
      title: note.title.trim() || "Task from note",
      description: note.content,
      folder_id: note.folder_id,
      subtasks: note.checklist.map((c) => ({
        id: createId(),
        title: c.text,
        is_completed: c.checked,
      })),
    });
    notifySuccess("Created task from note", {
      action: { label: "View Tasks", onClick: () => router.push("/tasks") },
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    softDeleteNote(id);
    setDeleteTarget(null);
    toast.success("Note moved to Trash", {
      action: { label: "Undo", onClick: () => restoreItem("note", id) },
    });
  }

  function renderCard(note: NoteRecord) {
    return (
      <div
        key={note.id}
        className={cn(
          "group flex flex-col justify-between rounded-xl border p-4 shadow-[var(--shadow-subtle)] transition-shadow hover:shadow-md",
          NOTE_COLOR_CLASSES[note.color]
        )}
      >
        <div>
          <div className="mb-1.5 flex items-start justify-between gap-2">
            <Link
              href={`/notes/${note.id}`}
              className="min-w-0 flex-1 break-words text-sm font-semibold text-foreground hover:underline"
            >
              {note.title || "Untitled note"}
            </Link>
            <button
              type="button"
              onClick={() => updateNote(note.id, { is_pinned: !note.is_pinned })}
              className={cn(
                "rounded-md p-1 transition-colors cursor-pointer",
                note.is_pinned
                  ? "text-accent"
                  : "text-muted-foreground opacity-60 hover:opacity-100"
              )}
              aria-label={note.is_pinned ? "Unpin note" : "Pin note"}
            >
              <Pin className="h-3.5 w-3.5" />
            </button>
          </div>

          <Link href={`/notes/${note.id}`} className="block">
            {note.content ? (
              <p className="line-clamp-4 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                {note.content}
              </p>
            ) : note.checklist.length > 0 ? (
              <ul className="space-y-1">
                {note.checklist.slice(0, 4).map((item) => (
                  <li
                    key={item.id}
                    className={cn(
                      "flex items-center gap-1.5 truncate text-xs text-muted-foreground",
                      item.checked && "opacity-70"
                    )}
                  >
                    {item.checked ? (
                      <CheckSquare className="h-3 w-3 shrink-0 text-accent" />
                    ) : (
                      <Square className="h-3 w-3 shrink-0" />
                    )}
                    <span className="truncate">{item.text || "Item"}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs italic text-muted-foreground/70">
                Empty note — click to write
              </p>
            )}
          </Link>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
          <span className="text-[11px] text-muted-foreground">
            Edited {formatShortDate(note.updated_at)}
          </span>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => handleConvertToTask(note)}
              className="rounded p-1 text-muted-foreground hover:bg-surface-muted hover:text-foreground cursor-pointer"
              title="Convert to Task"
              aria-label={`Convert ${note.title || "Untitled note"} to task`}
            >
              <CheckSquare className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                updateNote(note.id, { is_archived: !note.is_archived });
                notifySuccess(note.is_archived ? "Restored from archive" : "Note archived");
              }}
              className="rounded p-1 text-muted-foreground hover:bg-surface-muted hover:text-foreground cursor-pointer"
              title={note.is_archived ? "Unarchive" : "Archive"}
              aria-label={`${note.is_archived ? "Unarchive" : "Archive"} ${note.title || "Untitled note"}`}
            >
              {note.is_archived ? (
                <RotateCcw className="h-3.5 w-3.5" />
              ) : (
                <Archive className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(note)}
              className="rounded p-1 text-muted-foreground hover:bg-danger-soft hover:text-danger cursor-pointer"
              title="Delete note"
              aria-label={`Delete ${note.title || "Untitled note"}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-2">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes by title, content, or label..."
              className="pl-8"
            />
          </div>
          <Button
            variant={showArchived ? "default" : "outline"}
            size="sm"
            onClick={() => setShowArchived((prev) => !prev)}
          >
            <Archive className="h-3.5 w-3.5" />
            {showArchived ? "Archived" : "Archive"}
          </Button>
        </div>

        <Button variant="accent" size="sm" onClick={handleCreateNote}>
          <Plus className="h-3.5 w-3.5" />
          Create Note
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<StickyNote className="h-5 w-5" />}
          title={
            search.trim()
              ? "No matching notes"
              : showArchived
                ? "No archived notes"
                : "Your notebook is empty"
          }
          description={
            search.trim()
              ? "Try a different search term or clear your search filter."
              : "Create a note with just a title and write freely. Everything saves automatically."
          }
          action={
            !showArchived && !search.trim() && (
              <Button variant="accent" size="sm" onClick={handleCreateNote}>
                <Plus className="h-3.5 w-3.5" />
                Create Note
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-6">
          {pinned.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Pinned
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {pinned.map(renderCard)}
              </div>
            </div>
          )}

          {others.length > 0 && (
            <div className="space-y-2.5">
              {pinned.length > 0 && (
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Others
                </p>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {others.map(renderCard)}
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.title || "Untitled note"}"?`}
        description="This note will move to Trash where you can restore it anytime."
        confirmLabel="Move to Trash"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
