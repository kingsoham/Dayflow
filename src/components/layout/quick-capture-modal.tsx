"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  X,
  Plus,
  Loader2,
  CheckSquare,
  Rocket,
  Trophy,
  StickyNote,
  CalendarDays,
  BookOpen,
  Inbox,
} from "lucide-react";
import {
  createCalendarEvent,
  createChapter,
  createHackathon,
  createInboxItem,
  createNote,
  createProject,
  createStudyTopic,
  createSubject,
  createTask,
  readDb,
} from "@/lib/storage/local-store";
import { readAppSettings } from "@/lib/storage/settings-store";
import type { Priority } from "@/types/dayflow";
import type { CalendarCategory } from "@/lib/storage/types";
import { cn, toLocalIsoDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";

export type QuickAddKind =
  | "task"
  | "project"
  | "hackathon"
  | "note"
  | "event"
  | "study"
  | "inbox";

const QUICK_ADD_TABS: Array<{
  id: QuickAddKind;
  label: string;
  icon: typeof CheckSquare;
  placeholder: string;
}> = [
  { id: "task", label: "Task", icon: CheckSquare, placeholder: "What needs to get done?" },
  { id: "project", label: "Project", icon: Rocket, placeholder: "Project name..." },
  { id: "hackathon", label: "Hackathon", icon: Trophy, placeholder: "Hackathon name..." },
  { id: "note", label: "Note", icon: StickyNote, placeholder: "Note title..." },
  { id: "event", label: "Event", icon: CalendarDays, placeholder: "Event title..." },
  { id: "study", label: "Study", icon: BookOpen, placeholder: "Study topic..." },
  { id: "inbox", label: "Inbox", icon: Inbox, placeholder: "Capture anything for later..." },
];

export function QuickCaptureModal({
  open,
  onClose,
  defaultKind = "task",
}: {
  open: boolean;
  onClose: () => void;
  defaultKind?: QuickAddKind;
}) {
  if (!open) return null;
  return (
    <QuickCaptureModalBody
      key={defaultKind}
      onClose={onClose}
      defaultKind={defaultKind}
    />
  );
}

function QuickCaptureModalBody({
  onClose,
  defaultKind,
}: {
  onClose: () => void;
  defaultKind: QuickAddKind;
}) {
  const router = useRouter();

  const [kind, setKind] = useState<QuickAddKind>(defaultKind);
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [priority, setPriority] = useState<Priority>(
    () => readAppSettings().defaultTaskPriority
  );
  const [date, setDate] = useState(() => toLocalIsoDate());
  const [time, setTime] = useState("");
  const [eventCategory, setEventCategory] = useState<CalendarCategory>("personal");
  const [saving, setSaving] = useState(false);

  const activeTab = useMemo(
    () => QUICK_ADD_TABS.find((t) => t.id === kind) ?? QUICK_ADD_TABS[0],
    [kind]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function resetFields() {
    setTitle("");
    setDetails("");
    setPriority("medium");
    setTime("");
    setDate(toLocalIsoDate());
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    setSaving(true);
    try {
      if (kind === "task") {
        createTask({
          title: trimmed,
          description: details.trim(),
          priority,
          due_date: date || null,
        });
        toast.success("Task created", {
          action: { label: "View", onClick: () => router.push("/tasks") },
        });
      } else if (kind === "project") {
        const proj = createProject({
          name: trimmed,
          description: details.trim(),
          start_date: date || null,
        });
        toast.success("Project created", {
          action: {
            label: "Open",
            onClick: () => router.push(`/projects/${proj.id}`),
          },
        });
      } else if (kind === "hackathon") {
        createHackathon({
          name: trimmed,
          idea: details.trim(),
          start_date: date || null,
        });
        toast.success("Hackathon added", {
          action: {
            label: "View",
            onClick: () => router.push("/hackathons"),
          },
        });
      } else if (kind === "note") {
        const note = createNote({
          title: trimmed,
          content: details.trim(),
        });
        toast.success("Note created", {
          action: {
            label: "Open",
            onClick: () => router.push(`/notes/${note.id}`),
          },
        });
      } else if (kind === "event") {
        createCalendarEvent({
          title: trimmed,
          description: details.trim(),
          event_date: date || toLocalIsoDate(),
          start_time: time,
          category: eventCategory,
          priority,
        });
        toast.success("Event added", {
          action: { label: "Calendar", onClick: () => router.push("/calendar") },
        });
      } else if (kind === "study") {
        const db = readDb();
        let subject = db.subjects.find((s) => !s.deleted_at);
        if (!subject) {
          subject = createSubject({ name: "General Studies", color: "#10b981" });
        }
        const fresh = readDb();
        let chapter = fresh.chapters.find(
          (c) => !c.deleted_at && c.subject_id === subject!.id
        );
        if (!chapter) {
          chapter = createChapter({ subject_id: subject.id, title: "Topics" });
        }
        createStudyTopic({
          chapter_id: chapter.id,
          title: trimmed,
          description: details.trim(),
          priority,
          revision_date: date || null,
        });
        toast.success("Study topic added", {
          action: { label: "Studies", onClick: () => router.push("/studies") },
        });
      } else {
        createInboxItem({
          title: trimmed,
          description: details.trim(),
        });
        toast.success("Captured to Inbox");
      }

      resetFields();
      onClose();
    } catch {
      toast.error("Could not save item right now.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/35 p-4 pt-[11vh] "
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-surface shadow-[var(--shadow-popover)]">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-soft text-accent-foreground">
              <Plus className="h-3.5 w-3.5" />
            </span>
            <h2
              id="quick-add-title"
              className="text-sm font-semibold tracking-tight text-foreground"
            >
              Quick Add
            </h2>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="Close Quick Add"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Type switcher */}
        <div className="flex gap-1 overflow-x-auto border-b border-border bg-surface-muted/40 px-3 py-2">
          {QUICK_ADD_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = kind === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setKind(tab.id)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "bg-surface text-foreground shadow-[var(--shadow-subtle)] ring-1 ring-border"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className={cn("h-3.5 w-3.5", active && "text-accent")} />
                {tab.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 p-4">
          <Input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={activeTab.placeholder}
            className="h-10 text-sm"
          />

          <Textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder={
              kind === "note"
                ? "Start writing your note..."
                : "Optional description or notes..."
            }
            rows={kind === "note" ? 4 : 2}
          />

          {(kind === "task" || kind === "project" || kind === "hackathon" || kind === "event" || kind === "study") && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <label className="text-[11px] font-medium text-muted-foreground">
                  {kind === "project" || kind === "hackathon"
                    ? "Start date"
                    : kind === "task"
                      ? "Due date"
                      : "Date"}
                </label>
                <Input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="h-8 w-36 text-xs"
                  aria-label={
                    kind === "project" || kind === "hackathon"
                      ? "Start date"
                      : kind === "task"
                        ? "Due date"
                        : "Date"
                  }
                />
              </div>
              {kind === "event" && (
                <>
                  <Input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="h-8 w-28 text-xs"
                    aria-label="Time"
                  />
                  <select
                    value={eventCategory}
                    onChange={(e) => setEventCategory(e.target.value as CalendarCategory)}
                    className="h-8 rounded-lg border border-border bg-surface px-2 text-xs text-foreground"
                  >
                    <option value="personal">Personal</option>
                    <option value="task">Task</option>
                    <option value="deadline">Deadline</option>
                    <option value="exam">Exam</option>
                    <option value="study">Study</option>
                    <option value="milestone">Milestone</option>
                  </select>
                </>
              )}
              {(kind === "task" || kind === "study") && (
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as Priority)}
                  className="h-8 rounded-lg border border-border bg-surface px-2 text-xs text-foreground"
                  aria-label="Priority"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              variant="accent"
              disabled={saving || !title.trim()}
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Create {activeTab.label}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
