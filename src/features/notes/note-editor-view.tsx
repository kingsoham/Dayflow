"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  Pin,
  Archive,
  Trash2,
  CheckSquare,
  Plus,
  X,
  Check,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import {
  createId,
  createTask,
  restoreItem,
  softDeleteNote,
  updateNote,
} from "@/lib/storage/local-store";
import { useLocalDb } from "@/lib/storage/use-local-db";
import {
  NOTE_COLOR_CLASSES,
  type NoteChecklistItem,
  type NoteColor,
} from "@/lib/storage/types";
import { cn, formatShortDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

const COLOR_SWATCHES: Array<{ id: NoteColor; dot: string; label: string }> = [
  { id: "default", dot: "bg-surface border-border-strong", label: "Default" },
  { id: "mint", dot: "bg-emerald-300 border-emerald-400", label: "Mint" },
  { id: "sky", dot: "bg-sky-300 border-sky-400", label: "Sky" },
  { id: "amber", dot: "bg-amber-300 border-amber-400", label: "Amber" },
  { id: "rose", dot: "bg-rose-300 border-rose-400", label: "Rose" },
  { id: "lavender", dot: "bg-violet-300 border-violet-400", label: "Lavender" },
  { id: "slate", dot: "bg-slate-300 border-slate-400", label: "Slate" },
];

export function NoteEditorView({ noteId }: { noteId: string }) {
  const db = useLocalDb();
  const router = useRouter();
  const note = db.notes.find((n) => n.id === noteId && !n.deleted_at) ?? null;

  const [title, setTitle] = useState(note?.title ?? "");
  const [content, setContent] = useState(note?.content ?? "");
  const [checklist, setChecklist] = useState<NoteChecklistItem[]>(
    note?.checklist ?? []
  );
  const [newCheckItem, setNewCheckItem] = useState("");
  const [saveState, setSaveState] = useState<
    "saved" | "saving" | "conflict"
  >("saved");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const hydratedIdRef = useRef<string | null>(note ? note.id : null);
  const versionRef = useRef<number>(note?.version ?? 1);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!note) return;
    if (hydratedIdRef.current !== note.id) {
      hydratedIdRef.current = note.id;
      versionRef.current = note.version;
    }
  }, [note]);

  function scheduleSave(
    nextTitle: string,
    nextContent: string,
    nextChecklist: NoteChecklistItem[]
  ) {
    setSaveState("saving");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const res = updateNote(
        noteId,
        { title: nextTitle, content: nextContent, checklist: nextChecklist },
        versionRef.current
      );
      if (res.ok) {
        versionRef.current = res.note.version;
        setSaveState("saved");
      } else if (res.conflict) {
        setSaveState("conflict");
      }
    }, 500);
  }

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (!note) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center">
        <p className="text-sm font-medium text-foreground">Note not found</p>
        <p className="mt-1 text-xs text-muted-foreground">
          It may have been moved to Trash or deleted.
        </p>
        <Link href="/notes" className="mt-4 inline-block">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Notes
          </Button>
        </Link>
      </div>
    );
  }

  function handleAddChecklist(e: React.FormEvent) {
    e.preventDefault();
    if (!newCheckItem.trim()) return;
    const next = [
      ...checklist,
      { id: createId(), text: newCheckItem.trim(), checked: false },
    ];
    setChecklist(next);
    setNewCheckItem("");
    scheduleSave(title, content, next);
  }

  function handleDelete() {
    softDeleteNote(noteId);
    toast.success("Note moved to Trash", {
      action: { label: "Undo", onClick: () => restoreItem("note", noteId) },
    });
    router.push("/notes");
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/notes">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-3.5 w-3.5" />
            All Notes
          </Button>
        </Link>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            {saveState === "saving" ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Saving...
              </>
            ) : saveState === "conflict" ? (
              <>
                <AlertTriangle className="h-3.5 w-3.5 text-danger" />
                <button
                  type="button"
                  onClick={() => {
                    versionRef.current = note.version;
                    setTitle(note.title);
                    setContent(note.content);
                    setChecklist(note.checklist);
                    setSaveState("saved");
                  }}
                  className="text-danger underline cursor-pointer"
                >
                  Conflict — reload latest
                </button>
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5 text-accent" />
                Saved
              </>
            )}
          </span>

          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => {
              const res = updateNote(note.id, { is_pinned: !note.is_pinned });
              if (res.ok) versionRef.current = res.note.version;
            }}
            aria-label="Pin note"
          >
            <Pin className={cn("h-4 w-4", note.is_pinned && "text-accent")} />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => {
              createTask({
                title: title || "Task from note",
                description: content,
                folder_id: note.folder_id,
              });
              toast.success("Created task from note");
            }}
            title="Convert to Task"
            aria-label="Convert to Task"
          >
            <CheckSquare className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => {
              const res = updateNote(note.id, { is_archived: !note.is_archived });
              if (res.ok) versionRef.current = res.note.version;
              toast.success(note.is_archived ? "Unarchived" : "Archived");
            }}
            aria-label="Archive note"
          >
            <Archive className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setConfirmDelete(true)}
            aria-label="Delete note"
          >
            <Trash2 className="h-4 w-4 text-danger" />
          </Button>
        </div>
      </div>

      {/* Distraction-Free Writing Surface */}
      <div
        className={cn(
          "rounded-2xl border p-6 shadow-[var(--shadow-subtle)] sm:p-8",
          NOTE_COLOR_CLASSES[note.color]
        )}
      >
        <input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            scheduleSave(e.target.value, content, checklist);
          }}
          placeholder="Note title..."
          className="w-full bg-transparent text-2xl font-semibold tracking-tight text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
        />

        <p className="mt-1 text-[11px] text-muted-foreground">
          Created {formatShortDate(note.created_at)} · Last edited{" "}
          {formatShortDate(note.updated_at)}
        </p>

        <textarea
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            scheduleSave(title, e.target.value, checklist);
          }}
          placeholder="Start writing anything..."
          rows={10}
          className="mt-5 w-full resize-y bg-transparent text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
        />

        {/* Interactive Checklist */}
        <div className="mt-5 space-y-2 border-t border-border/60 pt-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Checklist
          </p>
          {checklist.map((item) => (
            <div key={item.id} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = checklist.map((c) =>
                    c.id === item.id ? { ...c, checked: !c.checked } : c
                  );
                  setChecklist(next);
                  scheduleSave(title, content, next);
                }}
                className={cn(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded border cursor-pointer",
                  item.checked
                    ? "border-accent bg-accent text-white dark:text-[#0e0e0f]"
                    : "border-border-strong"
                )}
                aria-label="Toggle checklist item"
              >
                {item.checked && <Check className="h-3 w-3" />}
              </button>
              <input
                value={item.text}
                onChange={(e) => {
                  const next = checklist.map((c) =>
                    c.id === item.id ? { ...c, text: e.target.value } : c
                  );
                  setChecklist(next);
                  scheduleSave(title, content, next);
                }}
                className={cn(
                  "flex-1 bg-transparent text-sm text-foreground focus:outline-none",
                  item.checked && "text-muted-foreground"
                )}
              />
              <button
                type="button"
                onClick={() => {
                  const next = checklist.filter((c) => c.id !== item.id);
                  setChecklist(next);
                  scheduleSave(title, content, next);
                }}
                className="text-muted-foreground hover:text-danger cursor-pointer"
                aria-label="Remove item"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          <form onSubmit={handleAddChecklist} className="flex gap-2 pt-1">
            <Input
              value={newCheckItem}
              onChange={(e) => setNewCheckItem(e.target.value)}
              placeholder="Add checklist item..."
              className="h-8 max-w-sm bg-surface/70 text-xs"
            />
            <Button type="submit" size="sm" variant="outline">
              <Plus className="h-3.5 w-3.5" />
              Add
            </Button>
          </form>
        </div>

        {/* Color Swatches */}
        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-border/60 pt-4">
          <span className="text-[11px] font-medium text-muted-foreground mr-1">
            Background
          </span>
          {COLOR_SWATCHES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                const res = updateNote(note.id, { color: s.id });
                if (res.ok) versionRef.current = res.note.version;
              }}
              className={cn(
                "h-5 w-5 rounded-full border-2 transition-transform cursor-pointer",
                s.dot,
                note.color === s.id ? "scale-110 ring-2 ring-accent/50" : ""
              )}
              aria-label={`Set color ${s.label}`}
              title={s.label}
            />
          ))}
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this note?"
        description="It will move to Trash where you can restore it anytime."
        confirmLabel="Move to Trash"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
