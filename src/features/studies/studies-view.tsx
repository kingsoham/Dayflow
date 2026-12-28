"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import {
  calculateStudyProgress,
  createChapter,
  createStudyTopic,
  createSubject,
  logStudySession,
  softDeleteChapter,
  softDeleteStudyTopic,
  softDeleteSubject,
  updateStudyTopic,
} from "@/lib/storage/local-store";
import { notifySuccess } from "@/lib/storage/settings-store";
import { useLocalDb } from "@/lib/storage/use-local-db";
import {
  STUDY_STATUSES,
  type StudyStatus,
  type StudyTopicRecord,
} from "@/lib/storage/types";
import { cn, formatShortDate, safeExternalUrl } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/shared/progress-bar";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

const STATUS_DOT: Record<StudyStatus, string> = {
  not_started: "bg-border-strong",
  learning: "bg-foreground/70",
  practicing: "bg-foreground",
  revision_pending: "bg-warning",
  completed: "bg-accent",
};

type PendingDelete =
  | { kind: "subject"; id: string; title: string }
  | { kind: "chapter"; id: string; title: string }
  | null;

export function StudiesView() {
  const db = useLocalDb();

  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [subjectName, setSubjectName] = useState("");
  const [examDate, setExamDate] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [chapterTitle, setChapterTitle] = useState("");
  const [topicInputs, setTopicInputs] = useState<Record<string, string>>({});
  const [expandedChapters, setExpandedChapters] = useState<Record<string, boolean>>({});
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);
  const [newQuestion, setNewQuestion] = useState("");
  const [newLink, setNewLink] = useState("");

  // Focus / Study Timer (wall-clock anchored so background tabs never drift)
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  const selectedTopic: StudyTopicRecord | null =
    db.study_topics.find((t) => t.id === selectedTopicId && !t.deleted_at) ?? null;

  function handleSelectTopic(id: string | null) {
    setSelectedTopicId(id);
    setNewQuestion("");
    setNewLink("");
  }

  useEffect(() => {
    if (!selectedTopicId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleSelectTopic(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedTopicId]);

  useEffect(() => {
    if (!timerRunning) return;
    const startedAt = Date.now() - timerSeconds * 1000;
    const id = setInterval(() => {
      setTimerSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerRunning]);

  const subjects = useMemo(
    () => db.subjects.filter((s) => !s.deleted_at),
    [db.subjects]
  );

  const activeSubjectIds = useMemo(
    () => new Set(subjects.map((s) => s.id)),
    [subjects]
  );

  const activeChapterIds = useMemo(
    () =>
      new Set(
        db.chapters
          .filter((c) => !c.deleted_at && activeSubjectIds.has(c.subject_id))
          .map((c) => c.id)
      ),
    [db.chapters, activeSubjectIds]
  );

  const activeTopics = useMemo(
    () =>
      db.study_topics.filter(
        (t) => !t.deleted_at && activeChapterIds.has(t.chapter_id)
      ),
    [db.study_topics, activeChapterIds]
  );

  const selectedSubject =
    subjects.find((s) => s.id === selectedSubjectId) ?? subjects[0] ?? null;

  const subjectChapters = useMemo(
    () =>
      selectedSubject
        ? db.chapters.filter(
            (c) => !c.deleted_at && c.subject_id === selectedSubject.id
          )
        : [],
    [db.chapters, selectedSubject]
  );

  const revisionQueue = useMemo(
    () => activeTopics.filter((t) => t.status === "revision_pending"),
    [activeTopics]
  );

  const totalStudyMinutes = useMemo(
    () => db.study_sessions.reduce((acc, s) => acc + s.duration_minutes, 0),
    [db.study_sessions]
  );

  const completedTopicsCount = useMemo(
    () => activeTopics.filter((t) => t.status === "completed").length,
    [activeTopics]
  );

  const overallTopicPct = calculateStudyProgress(activeTopics);

  function formatTimer(sec: number) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) {
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function handleSaveSession() {
    const mins = Math.max(1, Math.round(timerSeconds / 60));
    logStudySession({
      subject_id: selectedSubject?.id ?? null,
      duration_minutes: mins,
      notes: selectedSubject ? `Studied ${selectedSubject.name}` : "Focus session",
    });
    setTimerRunning(false);
    setTimerSeconds(0);
    toast.success(`Logged ${mins} min study session`);
  }

  function getSubjectProgress(subjectId: string) {
    const chIds = new Set(
      db.chapters
        .filter((c) => !c.deleted_at && c.subject_id === subjectId)
        .map((c) => c.id)
    );
    const topics = activeTopics.filter((t) => chIds.has(t.chapter_id));
    if (topics.length === 0) return { pct: 0, done: 0, total: 0 };
    const done = topics.filter((t) => t.status === "completed").length;
    return {
      pct: calculateStudyProgress(topics),
      done,
      total: topics.length,
    };
  }

  function handleAddSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!subjectName.trim()) return;
    const created = createSubject({
      name: subjectName,
      exam_date: examDate || null,
    });
    setSelectedSubjectId(created.id);
    setSubjectName("");
    setExamDate("");
    setSubjectModalOpen(false);
    toast.success("Subject added");
  }

  function handleConfirmDelete() {
    if (!pendingDelete) return;
    if (pendingDelete.kind === "subject") {
      softDeleteSubject(pendingDelete.id);
      if (selectedSubjectId === pendingDelete.id) setSelectedSubjectId(null);
      toast.success("Subject moved to Trash");
    } else {
      softDeleteChapter(pendingDelete.id);
      toast.success("Chapter moved to Trash");
    }
    setPendingDelete(null);
  }

  const selectedProgress = selectedSubject
    ? getSubjectProgress(selectedSubject.id)
    : { pct: 0, done: 0, total: 0 };

  return (
    <div className="space-y-5">
      {/* Compact Subheader */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[13px] text-muted-foreground">
          Organize subjects, chapters, topics, exam dates, and focused study sessions.
        </p>
        <Button
          size="sm"
          variant="default"
          onClick={() => {
            setSubjectName("");
            setExamDate("");
            setSubjectModalOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          New Subject
        </Button>
      </div>

      {/* Unified 4-Metric Strip */}
      <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Subjects
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-foreground">
            {subjects.length}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Active courses
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Topics Completed
          </p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tracking-[-0.02em] tabular-nums text-foreground">
              {activeTopics.length > 0
                ? `${completedTopicsCount}/${activeTopics.length}`
                : "—"}
            </span>
            {activeTopics.length > 0 && (
              <span className="text-xs tabular-nums text-muted-foreground">
                {overallTopicPct}%
              </span>
            )}
          </div>
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300"
              style={{ width: `${overallTopicPct}%` }}
            />
          </div>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Revision Pending
          </p>
          <p
            className={cn(
              "mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums",
              revisionQueue.length > 0 ? "text-warning" : "text-foreground"
            )}
          >
            {revisionQueue.length}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {revisionQueue.length === 0 ? "All reviewed" : "Queued for review"}
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-medium text-muted-foreground">
            Study Time Logged
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-foreground">
            {(totalStudyMinutes / 60).toFixed(1)}h
          </p>
          <p className="mt-1.5 text-[11px] tabular-nums text-muted-foreground">
            {db.study_sessions.length}{" "}
            {db.study_sessions.length === 1 ? "session" : "sessions"}
          </p>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[272px_minmax(0,1fr)]">
        {/* Left Rail: Timer, Subjects, Revision Queue */}
        <aside className="space-y-4">
          {/* Focus Timer */}
          <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                Focus Timer
              </span>
              {selectedSubject && (
                <span className="max-w-[120px] truncate text-[11px] text-muted-foreground">
                  {selectedSubject.name}
                </span>
              )}
            </div>

            <p className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-foreground">
              {formatTimer(timerSeconds)}
            </p>

            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant={timerRunning ? "outline" : "default"}
                className="flex-1"
                onClick={() => setTimerRunning((r) => !r)}
              >
                {timerRunning ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                {timerRunning ? "Pause" : "Start"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={timerSeconds === 0}
                onClick={handleSaveSession}
              >
                <Save className="h-3.5 w-3.5" />
                Log
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                disabled={timerSeconds === 0 && !timerRunning}
                onClick={() => {
                  setTimerRunning(false);
                  setTimerSeconds(0);
                }}
                aria-label="Reset timer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* Subjects Selector */}
          <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground">
                Subjects
              </span>
              <button
                type="button"
                onClick={() => {
                  setSubjectName("");
                  setExamDate("");
                  setSubjectModalOpen(true);
                }}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-muted hover:text-foreground cursor-pointer"
                aria-label="Add subject"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            {subjects.length === 0 ? (
              <p className="py-3 text-center text-xs text-muted-foreground">
                No subjects yet
              </p>
            ) : (
              <div className="space-y-1.5">
                {subjects.map((subj) => {
                  const prog = getSubjectProgress(subj.id);
                  const active = selectedSubject?.id === subj.id;
                  return (
                    <button
                      key={subj.id}
                      type="button"
                      onClick={() => setSelectedSubjectId(subj.id)}
                      className={cn(
                        "w-full rounded-md border p-2.5 text-left transition-colors cursor-pointer",
                        active
                          ? "border-primary bg-surface-muted/60"
                          : "border-transparent hover:border-border hover:bg-surface-muted/35"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[13px] font-medium text-foreground">
                          {subj.name}
                        </span>
                        <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                          {prog.pct}%
                        </span>
                      </div>
                      <ProgressBar value={prog.pct} className="mt-1.5 h-1" />
                      <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-muted-foreground">
                        <span className="tabular-nums">
                          {prog.done}/{prog.total} topics
                        </span>
                        {subj.exam_date && (
                          <span className="inline-flex items-center gap-1 text-warning">
                            <CalendarDays className="h-2.5 w-2.5" />
                            {formatShortDate(subj.exam_date)}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Revision Pending Queue */}
          <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground">
                Revision Queue
              </span>
              <Badge variant={revisionQueue.length > 0 ? "warning" : "default"}>
                {revisionQueue.length}
              </Badge>
            </div>
            {revisionQueue.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No topics marked for revision.
              </p>
            ) : (
              <ul className="max-h-40 space-y-1.5 overflow-y-auto">
                {revisionQueue.map((t) => (
                  <li
                    key={t.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface-muted/25 px-2.5 py-1.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedTopicId(t.id)}
                      className="min-w-0 truncate font-medium text-foreground hover:underline cursor-pointer"
                    >
                      {t.title}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateStudyTopic(t.id, { status: "completed" })
                      }
                      className="shrink-0 text-[11px] font-medium text-accent hover:underline cursor-pointer"
                    >
                      Done
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        {/* Right Canvas: Selected Subject Chapters & Topics */}
        <div className="min-w-0">
          {!selectedSubject ? (
            <EmptyState
              icon={<BookOpen className="h-5 w-5" />}
              title="No subjects yet"
              description="Create a subject to organize chapters, topics, important questions, and revision dates."
              action={
                <Button
                  size="sm"
                  variant="default"
                  onClick={() => {
                    setSubjectName("");
                    setExamDate("");
                    setSubjectModalOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create first subject
                </Button>
              }
            />
          ) : (
            <div className="rounded-lg border border-border bg-surface">
              {/* Subject Header */}
              <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-base font-semibold tracking-[-0.01em] text-foreground">
                      {selectedSubject.name}
                    </h2>
                    {selectedSubject.exam_date && (
                      <Badge variant="warning">
                        Exam {formatShortDate(selectedSubject.exam_date)}
                      </Badge>
                    )}
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <ProgressBar
                      value={selectedProgress.pct}
                      label={`${selectedSubject.name} progress`}
                      className="max-w-xs h-1.5"
                    />
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                      {selectedProgress.done}/{selectedProgress.total} topics (
                      {selectedProgress.pct}%)
                    </span>
                  </div>
                </div>

                <Button
                  size="icon-sm"
                  variant="ghost"
                  className="shrink-0 text-muted-foreground hover:bg-danger-soft hover:text-danger"
                  onClick={() =>
                    setPendingDelete({
                      kind: "subject",
                      id: selectedSubject.id,
                      title: selectedSubject.name,
                    })
                  }
                  aria-label={`Delete ${selectedSubject.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>

              <div className="space-y-4 p-5">
                {/* Add Chapter Bar */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!chapterTitle.trim()) return;
                    const ch = createChapter({
                      subject_id: selectedSubject.id,
                      title: chapterTitle,
                    });
                    setExpandedChapters((prev) => ({ ...prev, [ch.id]: true }));
                    setChapterTitle("");
                    toast.success("Chapter added");
                  }}
                  className="flex gap-2"
                >
                  <Input
                    value={chapterTitle}
                    onChange={(e) => setChapterTitle(e.target.value)}
                    placeholder="Add a chapter (e.g., Arrays, Linked Lists)..."
                    className="h-9 flex-1 text-xs"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    variant="outline"
                    disabled={!chapterTitle.trim()}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Chapter
                  </Button>
                </form>

                {subjectChapters.length === 0 ? (
                  <EmptyState
                    compact
                    icon={<BookOpen className="h-4 w-4" />}
                    title="No chapters yet"
                    description="Add a chapter above to start listing topics."
                  />
                ) : (
                  <div className="space-y-3">
                    {subjectChapters.map((ch) => {
                      const topics = activeTopics.filter(
                        (t) => t.chapter_id === ch.id
                      );
                      const isOpen = expandedChapters[ch.id] ?? true;
                      const doneInCh = topics.filter(
                        (t) => t.status === "completed"
                      ).length;

                      return (
                        <div
                          key={ch.id}
                          className="overflow-hidden rounded-lg border border-border bg-surface-muted/20"
                        >
                          <div className="flex items-center justify-between px-3.5 py-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedChapters((prev) => ({
                                  ...prev,
                                  [ch.id]: !isOpen,
                                }))
                              }
                              className="flex min-w-0 items-center gap-2 text-left text-[13px] font-semibold text-foreground cursor-pointer"
                            >
                              {isOpen ? (
                                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                              )}
                              <span className="truncate">{ch.title}</span>
                              <span className="shrink-0 text-[11px] font-normal tabular-nums text-muted-foreground">
                                {doneInCh}/{topics.length}
                              </span>
                            </button>

                            <Button
                              size="icon-sm"
                              variant="ghost"
                              className="text-muted-foreground hover:bg-danger-soft hover:text-danger"
                              onClick={() =>
                                setPendingDelete({
                                  kind: "chapter",
                                  id: ch.id,
                                  title: ch.title,
                                })
                              }
                              aria-label={`Delete ${ch.title}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>

                          {isOpen && (
                            <div className="border-t border-border bg-surface">
                              {topics.length > 0 && (
                                <div className="divide-y divide-border">
                                  {topics.map((topic) => (
                                    <div
                                      key={topic.id}
                                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs transition-colors hover:bg-surface-muted/30"
                                    >
                                      <button
                                        type="button"
                                        onClick={() => setSelectedTopicId(topic.id)}
                                        className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                                      >
                                        <span
                                          className={cn(
                                            "h-2 w-2 shrink-0 rounded-full",
                                            STATUS_DOT[topic.status]
                                          )}
                                        />
                                        <span className="truncate font-medium text-foreground hover:underline">
                                          {topic.title}
                                        </span>
                                      </button>

                                      <div className="flex items-center gap-1.5">
                                        <input
                                          type="date"
                                          value={topic.revision_date ?? ""}
                                          onChange={(e) =>
                                            updateStudyTopic(topic.id, {
                                              revision_date:
                                                e.target.value || null,
                                            })
                                          }
                                          className="h-7 rounded-md border border-border bg-surface px-2 text-[11px] text-muted-foreground hover:border-border-strong hover:text-foreground"
                                          title="Revision date"
                                          aria-label={`Revision date for ${topic.title}`}
                                        />
                                        <select
                                          value={topic.status}
                                          onChange={(e) =>
                                            updateStudyTopic(topic.id, {
                                              status: e.target
                                                .value as StudyStatus,
                                            })
                                          }
                                          className="h-7 rounded-md border border-border bg-surface px-2 text-[11px] text-foreground"
                                          aria-label={`Status for ${topic.title}`}
                                        >
                                          {STUDY_STATUSES.map((s) => (
                                            <option key={s.id} value={s.id}>
                                              {s.label}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}

                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  const val = (topicInputs[ch.id] ?? "").trim();
                                  if (!val) return;
                                  createStudyTopic({
                                    chapter_id: ch.id,
                                    title: val,
                                  });
                                  setTopicInputs((prev) => ({
                                    ...prev,
                                    [ch.id]: "",
                                  }));
                                }}
                                className={cn(
                                  "flex gap-2 p-2.5",
                                  topics.length > 0 && "border-t border-border"
                                )}
                              >
                                <Input
                                  value={topicInputs[ch.id] ?? ""}
                                  onChange={(e) =>
                                    setTopicInputs((prev) => ({
                                      ...prev,
                                      [ch.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Add a topic..."
                                  className="h-8 flex-1 text-xs"
                                />
                                <Button
                                  type="submit"
                                  size="sm"
                                  variant="ghost"
                                  disabled={!(topicInputs[ch.id] ?? "").trim()}
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  Add
                                </Button>
                              </form>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* New Subject Modal */}
      {subjectModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSubjectModalOpen(false);
          }}
        >
          <form
            onSubmit={handleAddSubject}
            className="w-full max-w-md space-y-4 rounded-lg border border-border bg-surface-elevated p-5 shadow-[var(--shadow-popover)]"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">
                New Subject
              </h3>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setSubjectModalOpen(false)}
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Subject name
              </label>
              <Input
                autoFocus
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="e.g., Data Structures, Linear Algebra"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Exam date (optional)
              </label>
              <Input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSubjectModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                variant="default"
                disabled={!subjectName.trim()}
              >
                Create Subject
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Study Topic Detail Drawer */}
      {selectedTopic && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleSelectTopic(null);
          }}
        >
          <div className="flex h-full w-full max-w-md flex-col border-l border-border bg-surface-elevated shadow-[var(--shadow-popover)]">
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <span className="text-xs font-semibold text-foreground">
                Topic Details
              </span>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => {
                    softDeleteStudyTopic(selectedTopic.id);
                    setSelectedTopicId(null);
                    notifySuccess("Topic moved to Trash");
                  }}
                  aria-label="Delete topic"
                  className="text-muted-foreground hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => handleSelectTopic(null)}
                  aria-label="Close topic details"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground">
                  Title
                </label>
                <Input
                  value={selectedTopic.title}
                  onChange={(e) =>
                    updateStudyTopic(selectedTopic.id, { title: e.target.value })
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Status
                  </label>
                  <select
                    value={selectedTopic.status}
                    onChange={(e) =>
                      updateStudyTopic(selectedTopic.id, {
                        status: e.target.value as StudyStatus,
                      })
                    }
                    className="h-9 w-full rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
                  >
                    {STUDY_STATUSES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Revision Date
                  </label>
                  <Input
                    type="date"
                    value={selectedTopic.revision_date ?? ""}
                    onChange={(e) =>
                      updateStudyTopic(selectedTopic.id, {
                        revision_date: e.target.value || null,
                      })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-medium text-muted-foreground">
                    Practice Progress
                  </label>
                  <span className="font-semibold tabular-nums text-foreground">
                    {selectedTopic.practice_progress}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={selectedTopic.practice_progress}
                  onChange={(e) =>
                    updateStudyTopic(selectedTopic.id, {
                      practice_progress: Number(e.target.value),
                    })
                  }
                  className="w-full accent-accent"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground">
                  Personal Notes
                </label>
                <Textarea
                  value={selectedTopic.notes}
                  onChange={(e) =>
                    updateStudyTopic(selectedTopic.id, { notes: e.target.value })
                  }
                  placeholder="Write key concepts, formulas, or summaries..."
                  rows={4}
                />
              </div>

              <div className="space-y-2 border-t border-border pt-4">
                <label className="text-xs font-semibold text-foreground">
                  Important Questions ({selectedTopic.important_questions.length})
                </label>
                <ul className="space-y-1.5">
                  {selectedTopic.important_questions.map((q, idx) => (
                    <li
                      key={`${idx}-${q.slice(0, 12)}`}
                      className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs"
                    >
                      <span className="truncate">{q}</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateStudyTopic(selectedTopic.id, {
                            important_questions:
                              selectedTopic.important_questions.filter(
                                (_, i) => i !== idx
                              ),
                          })
                        }
                        className="text-muted-foreground hover:text-danger cursor-pointer"
                        aria-label="Remove question"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newQuestion.trim()) return;
                    updateStudyTopic(selectedTopic.id, {
                      important_questions: [
                        ...selectedTopic.important_questions,
                        newQuestion.trim(),
                      ],
                    });
                    setNewQuestion("");
                  }}
                  className="flex gap-2"
                >
                  <Input
                    value={newQuestion}
                    onChange={(e) => setNewQuestion(e.target.value)}
                    placeholder="Add exam question..."
                    className="h-8 text-xs"
                  />
                  <Button type="submit" size="sm" variant="outline">
                    Add
                  </Button>
                </form>
              </div>

              <div className="space-y-2 border-t border-border pt-4">
                <label className="text-xs font-semibold text-foreground">
                  Reference Links ({selectedTopic.reference_links.length})
                </label>
                <ul className="space-y-1.5">
                  {selectedTopic.reference_links.map((link, idx) => {
                    const safe = safeExternalUrl(link);
                    return (
                      <li
                        key={`${idx}-${link}`}
                        className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs"
                      >
                        {safe ? (
                          <a
                            href={safe}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-w-0 items-center gap-1 text-accent-foreground hover:underline"
                          >
                            <span className="truncate">{link}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="truncate text-muted-foreground">
                            {link}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            updateStudyTopic(selectedTopic.id, {
                              reference_links:
                                selectedTopic.reference_links.filter(
                                  (_, i) => i !== idx
                                ),
                            })
                          }
                          className="text-muted-foreground hover:text-danger cursor-pointer"
                          aria-label="Remove link"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const safe = safeExternalUrl(newLink);
                    if (!safe) {
                      toast.error("Enter a valid http:// or https:// URL.");
                      return;
                    }
                    updateStudyTopic(selectedTopic.id, {
                      reference_links: [...selectedTopic.reference_links, safe],
                    });
                    setNewLink("");
                  }}
                  className="flex gap-2"
                >
                  <Input
                    value={newLink}
                    onChange={(e) => setNewLink(e.target.value)}
                    placeholder="https://..."
                    className="h-8 text-xs"
                  />
                  <Button type="submit" size="sm" variant="outline">
                    Add
                  </Button>
                </form>
              </div>

              <div className="space-y-1 border-t border-border pt-4">
                <label className="text-[11px] font-medium text-muted-foreground">
                  Personal Remarks
                </label>
                <Textarea
                  value={selectedTopic.remarks}
                  onChange={(e) =>
                    updateStudyTopic(selectedTopic.id, {
                      remarks: e.target.value,
                    })
                  }
                  placeholder="Confidence level, weak spots, reminders..."
                  rows={2}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title={
          pendingDelete?.kind === "subject"
            ? `Delete "${pendingDelete.title}"?`
            : `Delete chapter "${pendingDelete?.title ?? ""}"?`
        }
        description="This item will move to Trash where you can restore it anytime."
        confirmLabel="Move to Trash"
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
