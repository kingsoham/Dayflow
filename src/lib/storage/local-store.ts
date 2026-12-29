"use client";

import type {
  CalendarCategory,
  CalendarEventRecord,
  ChapterRecord,
  ConvertibleType,
  FolderRecord,
  GoalRecord,
  GoalScope,
  HackathonMode,
  HackathonRecord,
  HackathonStatus,
  HabitLogRecord,
  HabitRecord,
  InboxRecord,
  InboxStatus,
  LocalDatabase,
  NoteChecklistItem,
  NoteColor,
  NoteRecord,
  ProjectRecord,
  StudySessionRecord,
  StudyTopicRecord,
  SubjectRecord,
  SubtaskItem,
  TaskRecord,
} from "./types";
import { toast } from "sonner";
import type { Priority, ProjectStatus, TaskStatus } from "@/types/dayflow";
import { toLocalIsoDate } from "@/lib/utils";

const STORAGE_KEY = "dayflow_local_db_v1";
const OWNER_KEY = "dayflow_owner_user_id_v1";
export const STORE_UPDATED_EVENT = "dayflow:store-updated";

export function readDbOwner(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

export function setDbOwner(userId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (userId) {
      window.localStorage.setItem(OWNER_KEY, userId);
    } else {
      window.localStorage.removeItem(OWNER_KEY);
    }
  } catch {
    // Ignore storage errors cleanly.
  }
}

export function clearLocalDbCache(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(OWNER_KEY);
    window.dispatchEvent(new CustomEvent(STORE_UPDATED_EVENT));
  } catch {
    // Ignore storage errors cleanly.
  }
}

function nowIso(): string {
  return new Date().toISOString();
}

export function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const EMPTY_LOCAL_DB: LocalDatabase = {
  folders: [],
  tasks: [],
  inbox: [],
  notes: [],
  projects: [],
  subjects: [],
  chapters: [],
  study_topics: [],
  study_sessions: [],
  calendar_events: [],
  goals: [],
  habits: [],
  habit_logs: [],
  hackathons: [],
};

export function readDb(): LocalDatabase {
  if (typeof window === "undefined") return EMPTY_LOCAL_DB;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY_LOCAL_DB };
    const p = JSON.parse(raw) as Partial<LocalDatabase>;
    return {
      folders: Array.isArray(p.folders) ? p.folders : [],
      tasks: Array.isArray(p.tasks) ? p.tasks : [],
      inbox: Array.isArray(p.inbox) ? p.inbox : [],
      notes: Array.isArray(p.notes) ? p.notes : [],
      projects: Array.isArray(p.projects) ? p.projects : [],
      subjects: Array.isArray(p.subjects) ? p.subjects : [],
      chapters: Array.isArray(p.chapters) ? p.chapters : [],
      study_topics: Array.isArray(p.study_topics) ? p.study_topics : [],
      study_sessions: Array.isArray(p.study_sessions) ? p.study_sessions : [],
      calendar_events: Array.isArray(p.calendar_events) ? p.calendar_events : [],
      goals: Array.isArray(p.goals) ? p.goals : [],
      habits: Array.isArray(p.habits) ? p.habits : [],
      habit_logs: Array.isArray(p.habit_logs) ? p.habit_logs : [],
      hackathons: Array.isArray(p.hackathons) ? p.hackathons : [],
    };
  } catch {
    return { ...EMPTY_LOCAL_DB };
  }
}

export function writeDb(db: LocalDatabase): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    window.dispatchEvent(new CustomEvent(STORE_UPDATED_EVENT));
    return true;
  } catch {
    toast.error(
      "Browser storage is full. Delete old items or shrink your avatar to keep saving changes.",
      { id: "dayflow-local-quota-error" }
    );
    return false;
  }
}

export function wouldCreateFolderCycle(
  folders: FolderRecord[],
  folderId: string,
  newParentId: string | null
): boolean {
  if (!newParentId) return false;
  if (newParentId === folderId) return true;
  let cursor: string | null = newParentId;
  const visited = new Set<string>();
  while (cursor) {
    if (cursor === folderId) return true;
    if (visited.has(cursor)) return true;
    visited.add(cursor);
    const parent = folders.find((f) => f.id === cursor);
    cursor = parent?.parent_id ?? null;
  }
  return false;
}

// -----------------------------------------------------------------------------
// Folders CRUD
// -----------------------------------------------------------------------------
export function createFolder(input: {
  name: string;
  parent_id?: string | null;
  icon?: string;
  color?: string;
}): FolderRecord {
  const db = readDb();
  const ts = nowIso();
  const folder: FolderRecord = {
    id: createId(),
    parent_id: input.parent_id ?? null,
    name: input.name.trim(),
    icon: input.icon ?? "folder",
    color: input.color ?? "#10b981",
    sort_order: db.folders.length,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  writeDb({ ...db, folders: [...db.folders, folder] });
  return folder;
}

export function updateFolder(
  id: string,
  patch: Partial<Pick<FolderRecord, "name" | "parent_id" | "icon" | "color">>
): { ok: true; folder: FolderRecord } | { ok: false; error: string } {
  const db = readDb();
  const existing = db.folders.find((f) => f.id === id);
  if (!existing) return { ok: false, error: "Folder not found." };
  if (
    patch.parent_id !== undefined &&
    wouldCreateFolderCycle(db.folders, id, patch.parent_id)
  ) {
    return {
      ok: false,
      error: "A folder cannot be moved inside itself or its subfolder.",
    };
  }
  const updated: FolderRecord = {
    ...existing,
    ...patch,
    name: patch.name !== undefined ? patch.name.trim() : existing.name,
    updated_at: nowIso(),
  };
  writeDb({
    ...db,
    folders: db.folders.map((f) => (f.id === id ? updated : f)),
  });
  return { ok: true, folder: updated };
}

function collectFolderDescendants(
  folders: FolderRecord[],
  rootId: string
): Set<string> {
  const result = new Set<string>([rootId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const f of folders) {
      if (f.parent_id && result.has(f.parent_id) && !result.has(f.id)) {
        result.add(f.id);
        changed = true;
      }
    }
  }
  return result;
}

export function softDeleteFolder(id: string): void {
  const db = readDb();
  const ts = nowIso();
  const ids = collectFolderDescendants(db.folders, id);
  writeDb({
    ...db,
    folders: db.folders.map((f) =>
      ids.has(f.id) ? { ...f, deleted_at: f.deleted_at ?? ts, updated_at: ts } : f
    ),
  });
}

// -----------------------------------------------------------------------------
// Tasks CRUD
// -----------------------------------------------------------------------------
export function createTask(input: {
  title: string;
  description?: string;
  notes?: string;
  category?: string;
  due_date?: string | null;
  priority?: Priority;
  status?: TaskStatus;
  folder_id?: string | null;
  project_id?: string | null;
  subtasks?: SubtaskItem[];
}): TaskRecord {
  const db = readDb();
  const ts = nowIso();
  const status = input.status ?? "not_started";
  const task: TaskRecord = {
    id: createId(),
    folder_id: input.folder_id ?? null,
    project_id: input.project_id ?? null,
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    notes: input.notes?.trim() ?? "",
    category: input.category?.trim() ?? "",
    due_date: input.due_date ?? null,
    priority: input.priority ?? "medium",
    status,
    subtasks: input.subtasks ?? [],
    sort_order: db.tasks.length,
    completed_at: status === "completed" ? ts : null,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  writeDb({ ...db, tasks: [task, ...db.tasks] });
  return task;
}

export function updateTask(
  id: string,
  patch: Partial<Omit<TaskRecord, "id" | "created_at">>
): TaskRecord | null {
  const db = readDb();
  const existing = db.tasks.find((t) => t.id === id);
  if (!existing) return null;
  const ts = nowIso();
  const nextStatus = patch.status ?? existing.status;
  const completedAt =
    patch.status !== undefined && patch.status !== existing.status
      ? nextStatus === "completed"
        ? ts
        : null
      : existing.completed_at;
  const updated: TaskRecord = {
    ...existing,
    ...patch,
    title: patch.title !== undefined ? patch.title : existing.title,
    status: nextStatus,
    completed_at: completedAt,
    updated_at: ts,
  };
  writeDb({
    ...db,
    tasks: db.tasks.map((t) => (t.id === id ? updated : t)),
  });
  return updated;
}

export function softDeleteTask(id: string): void {
  const db = readDb();
  const ts = nowIso();
  writeDb({
    ...db,
    tasks: db.tasks.map((t) =>
      t.id === id ? { ...t, deleted_at: ts, updated_at: ts } : t
    ),
  });
}

// -----------------------------------------------------------------------------
// Inbox CRUD & Conversions
// -----------------------------------------------------------------------------
export function createInboxItem(input: {
  title: string;
  description?: string;
  priority?: Priority;
  due_date?: string | null;
  folder_id?: string | null;
}): InboxRecord {
  const db = readDb();
  const ts = nowIso();
  const item: InboxRecord = {
    id: createId(),
    folder_id: input.folder_id ?? null,
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    priority: input.priority ?? "medium",
    due_date: input.due_date ?? null,
    status: "open",
    converted_type: null,
    converted_id: null,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  writeDb({ ...db, inbox: [item, ...db.inbox] });
  return item;
}

export function updateInboxItem(
  id: string,
  patch: Partial<
    Pick<
      InboxRecord,
      | "title"
      | "description"
      | "priority"
      | "due_date"
      | "folder_id"
      | "status"
      | "converted_type"
      | "converted_id"
    >
  >
): InboxRecord | null {
  const db = readDb();
  const existing = db.inbox.find((i) => i.id === id);
  if (!existing) return null;
  const updated: InboxRecord = {
    ...existing,
    ...patch,
    title: patch.title !== undefined ? patch.title.trim() : existing.title,
    updated_at: nowIso(),
  };
  writeDb({
    ...db,
    inbox: db.inbox.map((i) => (i.id === id ? updated : i)),
  });
  return updated;
}

export function softDeleteInboxItem(id: string): void {
  const db = readDb();
  const ts = nowIso();
  writeDb({
    ...db,
    inbox: db.inbox.map((i) =>
      i.id === id ? { ...i, deleted_at: ts, updated_at: ts } : i
    ),
  });
}

export function convertInboxItem(
  id: string,
  target: ConvertibleType
): { createdId: string } | null {
  const db = readDb();
  const item = db.inbox.find((i) => i.id === id);
  if (!item || item.deleted_at || item.status === "processed" || item.converted_id) {
    return null;
  }

  let createdId = "";
  if (target === "task") {
    createdId = createTask({
      title: item.title,
      description: item.description,
      priority: item.priority,
      due_date: item.due_date,
      folder_id: item.folder_id,
    }).id;
  } else if (target === "note") {
    createdId = createNote({
      title: item.title,
      content: item.description,
      folder_id: item.folder_id,
    }).id;
  } else if (target === "project") {
    createdId = createProject({
      name: item.title,
      description: item.description,
      start_date: item.due_date,
      folder_id: item.folder_id,
    }).id;
  } else {
    // Study topic: ensure at least one subject + chapter exists
    const currentDb = readDb();
    let subject = currentDb.subjects.find((s) => !s.deleted_at);
    if (!subject) {
      subject = createSubject({ name: "General Studies", color: "#0f766e" });
    }
    const freshDb = readDb();
    let chapter = freshDb.chapters.find(
      (c) => !c.deleted_at && c.subject_id === subject!.id
    );
    if (!chapter) {
      chapter = createChapter({ subject_id: subject.id, title: "Inbox Topics" });
    }
    createdId = createStudyTopic({
      chapter_id: chapter.id,
      title: item.title,
      description: item.description,
      priority: item.priority,
    }).id;
  }

  updateInboxItem(id, {
    status: "processed" as InboxStatus,
    converted_type: target,
    converted_id: createdId,
  });

  return { createdId };
}

// -----------------------------------------------------------------------------
// Notes CRUD
// -----------------------------------------------------------------------------
export function createNote(input?: {
  title?: string;
  content?: string;
  checklist?: NoteChecklistItem[];
  color?: NoteColor;
  labels?: string[];
  folder_id?: string | null;
}): NoteRecord {
  const db = readDb();
  const ts = nowIso();
  const note: NoteRecord = {
    id: createId(),
    folder_id: input?.folder_id ?? null,
    project_id: null,
    title: input?.title?.trim() ?? "",
    content: input?.content ?? "",
    checklist: input?.checklist ?? [],
    color: input?.color ?? "default",
    labels: input?.labels ?? [],
    is_pinned: false,
    is_archived: false,
    version: 1,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  writeDb({ ...db, notes: [note, ...db.notes] });
  return note;
}

export function updateNote(
  id: string,
  patch: Partial<
    Pick<
      NoteRecord,
      | "title"
      | "content"
      | "checklist"
      | "color"
      | "labels"
      | "is_pinned"
      | "is_archived"
      | "folder_id"
    >
  >,
  expectedVersion?: number
):
  | { ok: true; note: NoteRecord }
  | { ok: false; conflict: true; serverNote: NoteRecord }
  | { ok: false; conflict: false } {
  const db = readDb();
  const existing = db.notes.find((n) => n.id === id);
  if (!existing) return { ok: false, conflict: false };
  if (expectedVersion !== undefined && existing.version !== expectedVersion) {
    return { ok: false, conflict: true, serverNote: existing };
  }
  const updated: NoteRecord = {
    ...existing,
    ...patch,
    version: existing.version + 1,
    updated_at: nowIso(),
  };
  writeDb({
    ...db,
    notes: db.notes.map((n) => (n.id === id ? updated : n)),
  });
  return { ok: true, note: updated };
}

export function softDeleteNote(id: string): void {
  const db = readDb();
  const ts = nowIso();
  writeDb({
    ...db,
    notes: db.notes.map((n) =>
      n.id === id ? { ...n, deleted_at: ts, updated_at: ts } : n
    ),
  });
}

// -----------------------------------------------------------------------------
// Projects CRUD & Auto-Progress Calculation
// -----------------------------------------------------------------------------
export const PROJECT_STATUS_PROGRESS: Record<ProjectStatus, number> = {
  not_started: 0,
  planning: 10,
  on_hold: 25,
  pending: 30,
  in_progress: 50,
  testing: 75,
  ready_to_deploy: 90,
  deployed: 95,
  completed: 100,
};

export function getTaskCompletionCredit(task: TaskRecord): number {
  if (task.status === "completed") return 1;
  const subtasks = task.subtasks ?? [];
  if (subtasks.length > 0) {
    const doneSub = subtasks.filter((s) => s.is_completed).length;
    const subRatio = doneSub / subtasks.length;
    if (task.status === "in_progress") return Math.max(0.25, subRatio);
    if (task.status === "pending") return Math.max(0.15, subRatio);
    return subRatio;
  }
  if (task.status === "in_progress") return 0.5;
  if (task.status === "pending") return 0.25;
  return 0;
}

export function getStudyTopicCredit(topic: StudyTopicRecord): number {
  if (topic.status === "completed") return 1;
  const practice = Math.max(0, Math.min(100, topic.practice_progress ?? 0)) / 100;
  if (topic.status === "revision_pending") return Math.max(0.8, practice);
  if (topic.status === "practicing") return Math.max(0.5, practice);
  if (topic.status === "learning") return Math.max(0.25, practice);
  return practice;
}

export function calculateStudyProgress(topics: StudyTopicRecord[]): number {
  if (topics.length === 0) return 0;
  const credit = topics.reduce((sum, t) => sum + getStudyTopicCredit(t), 0);
  return Math.round((credit / topics.length) * 100);
}

export interface ProjectProgressBreakdown {
  pct: number;
  done: number;
  total: number;
  mode: "auto" | "manual";
  source: "items" | "status" | "manual";
}

export function getProjectProgressBreakdown(
  project: ProjectRecord,
  tasks: TaskRecord[]
): ProjectProgressBreakdown {
  const linkedTasks = tasks.filter(
    (t) => !t.deleted_at && t.project_id === project.id
  );
  const features = project.features ?? [];
  const completedFeatures = features.filter(
    (f) => f.bucket === "completed"
  ).length;
  const remainingFeatures = features.filter(
    (f) => f.bucket === "remaining"
  ).length;
  const milestones = project.milestones ?? [];
  const completedMilestones = milestones.filter((m) => m.is_completed).length;
  const doneTasks = linkedTasks.filter((t) => t.status === "completed").length;
  const taskCredit = linkedTasks.reduce(
    (sum, t) => sum + getTaskCompletionCredit(t),
    0
  );

  const done = completedFeatures + completedMilestones + doneTasks;
  const weightedDone = completedFeatures + completedMilestones + taskCredit;
  const total =
    completedFeatures + remainingFeatures + milestones.length + linkedTasks.length;

  if (project.progress_mode === "manual") {
    return {
      pct: Math.max(0, Math.min(100, project.manual_progress)),
      done,
      total,
      mode: "manual",
      source: "manual",
    };
  }

  const stagePct = PROJECT_STATUS_PROGRESS[project.status] ?? 0;

  if (total === 0) {
    return {
      pct: stagePct,
      done: 0,
      total: 0,
      mode: "auto",
      source: "status",
    };
  }

  const itemPct = Math.round((weightedDone / total) * 100);
  if (stagePct > itemPct) {
    return {
      pct: stagePct,
      done,
      total,
      mode: "auto",
      source: "status",
    };
  }

  return {
    pct: itemPct,
    done,
    total,
    mode: "auto",
    source: "items",
  };
}

export function calculateProjectProgress(
  project: ProjectRecord,
  tasks: TaskRecord[]
): number {
  return getProjectProgressBreakdown(project, tasks).pct;
}

export function createProject(input: {
  name: string;
  description?: string;
  goals?: string;
  tech_stack?: string[];
  start_date?: string | null;
  deadline?: string | null;
  status?: ProjectStatus;
  folder_id?: string | null;
  github_url?: string;
  live_url?: string;
  docs_url?: string;
}): ProjectRecord {
  const db = readDb();
  const ts = nowIso();
  const project: ProjectRecord = {
    id: createId(),
    folder_id: input.folder_id ?? null,
    name: input.name.trim(),
    description: input.description?.trim() ?? "",
    goals: input.goals?.trim() ?? "",
    icon: "rocket",
    tech_stack: input.tech_stack ?? [],
    start_date: input.start_date ?? null,
    deadline: input.deadline ?? null,
    status: input.status ?? "planning",
    progress_mode: "auto",
    manual_progress: 0,
    github_url: input.github_url?.trim() ?? "",
    live_url: input.live_url?.trim() ?? "",
    docs_url: input.docs_url?.trim() ?? "",
    notes: "",
    milestones: [],
    features: [],
    issues: [],
    activity: [
      { id: createId(), message: "Project created", created_at: ts },
    ],
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  writeDb({ ...db, projects: [project, ...db.projects] });
  return project;
}

export function updateProject(
  id: string,
  patch: Partial<Omit<ProjectRecord, "id" | "created_at">>,
  activityMessage?: string
): ProjectRecord | null {
  const db = readDb();
  const existing = db.projects.find((p) => p.id === id);
  if (!existing) return null;
  const ts = nowIso();
  const nextActivity = activityMessage
    ? [
        { id: createId(), message: activityMessage, created_at: ts },
        ...existing.activity,
      ].slice(0, 40)
    : existing.activity;

  const updated: ProjectRecord = {
    ...existing,
    ...patch,
    name: patch.name !== undefined ? patch.name.trim() : existing.name,
    activity: patch.activity ?? nextActivity,
    updated_at: ts,
  };
  writeDb({
    ...db,
    projects: db.projects.map((p) => (p.id === id ? updated : p)),
  });
  return updated;
}

export function softDeleteProject(id: string): void {
  const db = readDb();
  const ts = nowIso();
  writeDb({
    ...db,
    projects: db.projects.map((p) =>
      p.id === id ? { ...p, deleted_at: ts, updated_at: ts } : p
    ),
  });
}

// -----------------------------------------------------------------------------
// Studies CRUD
// -----------------------------------------------------------------------------
export function createSubject(input: {
  name: string;
  description?: string;
  color?: string;
  exam_date?: string | null;
  folder_id?: string | null;
}): SubjectRecord {
  const db = readDb();
  const ts = nowIso();
  const subject: SubjectRecord = {
    id: createId(),
    folder_id: input.folder_id ?? null,
    name: input.name.trim(),
    description: input.description?.trim() ?? "",
    color: input.color ?? "#10b981",
    exam_date: input.exam_date ?? null,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  writeDb({ ...db, subjects: [subject, ...db.subjects] });
  return subject;
}

export function softDeleteSubject(id: string): void {
  const db = readDb();
  const ts = nowIso();
  const chapterIds = new Set(
    db.chapters.filter((c) => c.subject_id === id).map((c) => c.id)
  );
  writeDb({
    ...db,
    subjects: db.subjects.map((s) =>
      s.id === id ? { ...s, deleted_at: ts, updated_at: ts } : s
    ),
    chapters: db.chapters.map((c) =>
      chapterIds.has(c.id) ? { ...c, deleted_at: c.deleted_at ?? ts, updated_at: ts } : c
    ),
    study_topics: db.study_topics.map((t) =>
      chapterIds.has(t.chapter_id)
        ? { ...t, deleted_at: t.deleted_at ?? ts, updated_at: ts }
        : t
    ),
  });
}

export function createChapter(input: {
  subject_id: string;
  title: string;
  description?: string;
}): ChapterRecord {
  const db = readDb();
  const ts = nowIso();
  const chapter: ChapterRecord = {
    id: createId(),
    subject_id: input.subject_id,
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  writeDb({ ...db, chapters: [...db.chapters, chapter] });
  return chapter;
}

export function softDeleteChapter(id: string): void {
  const db = readDb();
  const ts = nowIso();
  writeDb({
    ...db,
    chapters: db.chapters.map((c) =>
      c.id === id ? { ...c, deleted_at: ts, updated_at: ts } : c
    ),
    study_topics: db.study_topics.map((t) =>
      t.chapter_id === id ? { ...t, deleted_at: t.deleted_at ?? ts, updated_at: ts } : t
    ),
  });
}

export function softDeleteStudyTopic(id: string): void {
  const db = readDb();
  const ts = nowIso();
  writeDb({
    ...db,
    study_topics: db.study_topics.map((t) =>
      t.id === id ? { ...t, deleted_at: ts, updated_at: ts } : t
    ),
  });
}

export function createStudyTopic(input: {
  chapter_id: string;
  parent_topic_id?: string | null;
  title: string;
  description?: string;
  priority?: Priority;
  revision_date?: string | null;
}): StudyTopicRecord {
  const db = readDb();
  const ts = nowIso();
  const topic: StudyTopicRecord = {
    id: createId(),
    chapter_id: input.chapter_id,
    parent_topic_id: input.parent_topic_id ?? null,
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    notes: "",
    important_questions: [],
    reference_links: [],
    status: "not_started",
    priority: input.priority ?? "medium",
    revision_date: input.revision_date ?? null,
    practice_progress: 0,
    remarks: "",
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  writeDb({ ...db, study_topics: [...db.study_topics, topic] });
  return topic;
}

export function updateStudyTopic(
  id: string,
  patch: Partial<Omit<StudyTopicRecord, "id" | "created_at">>
): StudyTopicRecord | null {
  const db = readDb();
  const existing = db.study_topics.find((t) => t.id === id);
  if (!existing) return null;
  const updated: StudyTopicRecord = {
    ...existing,
    ...patch,
    updated_at: nowIso(),
  };
  writeDb({
    ...db,
    study_topics: db.study_topics.map((t) => (t.id === id ? updated : t)),
  });
  return updated;
}

export function logStudySession(input: {
  subject_id?: string | null;
  duration_minutes: number;
  notes?: string;
}): StudySessionRecord {
  const db = readDb();
  const session: StudySessionRecord = {
    id: createId(),
    subject_id: input.subject_id ?? null,
    duration_minutes: Math.max(1, Math.round(input.duration_minutes)),
    notes: input.notes?.trim() ?? "",
    created_at: nowIso(),
  };
  writeDb({ ...db, study_sessions: [session, ...db.study_sessions] });
  return session;
}

// -----------------------------------------------------------------------------
// Calendar Events CRUD
// -----------------------------------------------------------------------------
export function createCalendarEvent(input: {
  title: string;
  description?: string;
  event_date: string;
  start_time?: string;
  end_time?: string;
  category?: CalendarCategory;
  priority?: Priority;
  project_id?: string | null;
  task_id?: string | null;
  folder_id?: string | null;
}): CalendarEventRecord {
  const db = readDb();
  const ts = nowIso();
  const event: CalendarEventRecord = {
    id: createId(),
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    event_date: input.event_date,
    start_time: input.start_time ?? "",
    end_time: input.end_time ?? "",
    category: input.category ?? "personal",
    priority: input.priority ?? "medium",
    folder_id: input.folder_id ?? null,
    project_id: input.project_id ?? null,
    task_id: input.task_id ?? null,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  writeDb({ ...db, calendar_events: [...db.calendar_events, event] });
  return event;
}

export function softDeleteCalendarEvent(id: string): void {
  const db = readDb();
  const ts = nowIso();
  writeDb({
    ...db,
    calendar_events: db.calendar_events.map((e) =>
      e.id === id ? { ...e, deleted_at: ts, updated_at: ts } : e
    ),
  });
}

// -----------------------------------------------------------------------------
// Goals & Habits CRUD + Streak Helper
// -----------------------------------------------------------------------------
export function createGoal(input: {
  title: string;
  scope: GoalScope;
  target_value: number;
  unit?: string;
}): GoalRecord {
  const db = readDb();
  const ts = nowIso();
  const today = toLocalIsoDate();
  const end =
    input.scope === "weekly"
      ? (() => {
          const d = new Date(`${today}T00:00:00`);
          d.setDate(d.getDate() + 6);
          return toLocalIsoDate(d);
        })()
      : today;
  const goal: GoalRecord = {
    id: createId(),
    title: input.title.trim(),
    scope: input.scope,
    target_value: Math.max(1, input.target_value),
    current_value: 0,
    unit: input.unit?.trim() || "tasks",
    period_start: today,
    period_end: end,
    is_completed: false,
    created_at: ts,
    updated_at: ts,
  };
  writeDb({ ...db, goals: [goal, ...db.goals] });
  return goal;
}

/**
 * Automatically resets daily/weekly goals when their period has expired.
 */
export function normalizeGoalForCurrentPeriod(
  goal: GoalRecord,
  todayIso: string = toLocalIsoDate()
): GoalRecord {
  if (goal.period_end >= todayIso) return goal;
  const end =
    goal.scope === "weekly"
      ? (() => {
          const d = new Date(`${todayIso}T00:00:00`);
          d.setDate(d.getDate() + 6);
          return toLocalIsoDate(d);
        })()
      : todayIso;
  return {
    ...goal,
    current_value: 0,
    is_completed: false,
    period_start: todayIso,
    period_end: end,
  };
}

export function updateGoalProgress(id: string, nextValue: number): void {
  const db = readDb();
  const ts = nowIso();
  const today = toLocalIsoDate();
  writeDb({
    ...db,
    goals: db.goals.map((raw) => {
      if (raw.id !== id) return raw;
      const g = normalizeGoalForCurrentPeriod(raw, today);
      const clamped = Math.max(0, nextValue);
      return {
        ...g,
        current_value: clamped,
        is_completed: clamped >= g.target_value,
        updated_at: ts,
      };
    }),
  });
}

export function deleteGoal(id: string): void {
  const db = readDb();
  writeDb({ ...db, goals: db.goals.filter((g) => g.id !== id) });
}

export function createHabit(input: {
  title: string;
  description?: string;
  color?: string;
  target_per_week?: number;
}): HabitRecord {
  const db = readDb();
  const ts = nowIso();
  const habit: HabitRecord = {
    id: createId(),
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    color: input.color ?? "#10b981",
    target_per_week: Math.min(7, Math.max(1, input.target_per_week ?? 7)),
    is_archived: false,
    created_at: ts,
    updated_at: ts,
  };
  writeDb({ ...db, habits: [habit, ...db.habits] });
  return habit;
}

export function deleteHabit(id: string): void {
  const db = readDb();
  writeDb({
    ...db,
    habits: db.habits.filter((h) => h.id !== id),
    habit_logs: db.habit_logs.filter((l) => l.habit_id !== id),
  });
}

export function toggleHabitLog(habitId: string, logDate: string): void {
  const db = readDb();
  const existing = db.habit_logs.find(
    (l) => l.habit_id === habitId && l.log_date === logDate
  );
  let nextLogs: HabitLogRecord[];
  if (existing) {
    nextLogs = db.habit_logs.map((l) =>
      l.id === existing.id ? { ...l, completed: !l.completed } : l
    );
  } else {
    nextLogs = [
      ...db.habit_logs,
      { id: createId(), habit_id: habitId, log_date: logDate, completed: true },
    ];
  }
  writeDb({ ...db, habit_logs: nextLogs });
}

export function calculateHabitStreak(
  habitId: string,
  logs: HabitLogRecord[],
  referenceDate: Date = new Date()
): number {
  const doneDates = new Set(
    logs
      .filter((l) => l.habit_id === habitId && l.completed)
      .map((l) => l.log_date)
  );
  let streak = 0;
  const cursor = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  while (true) {
    const iso = toLocalIsoDate(cursor);
    if (doneDates.has(iso)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else if (streak === 0) {
      // Allow streak to continue if today isn't logged yet but yesterday was.
      cursor.setDate(cursor.getDate() - 1);
      const yIso = toLocalIsoDate(cursor);
      if (doneDates.has(yIso)) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    } else {
      break;
    }
  }
  return streak;
}

// -----------------------------------------------------------------------------
// Hackathons CRUD
// -----------------------------------------------------------------------------
export function createHackathon(input: {
  name: string;
  organizer?: string;
  platform_url?: string;
  mode?: HackathonMode;
  location?: string;
  status?: HackathonStatus;
  registration_deadline?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  team_name?: string;
  team_size?: number;
  prize_pool?: string;
  theme?: string;
  idea?: string;
  notes?: string;
  project_id?: string | null;
}): HackathonRecord {
  const db = readDb();
  const ts = nowIso();
  const rawSize = Number(input.team_size ?? 1);
  const teamSize = Number.isFinite(rawSize)
    ? Math.min(20, Math.max(1, Math.round(rawSize)))
    : 1;
  const hackathon: HackathonRecord = {
    id: createId(),
    name: input.name.trim(),
    organizer: input.organizer?.trim() ?? "",
    platform_url: input.platform_url?.trim() ?? "",
    mode: input.mode ?? "online",
    location: input.location?.trim() ?? "",
    status: input.status ?? "interested",
    registration_deadline: input.registration_deadline ?? null,
    start_date: input.start_date ?? null,
    end_date: input.end_date ?? null,
    team_name: input.team_name?.trim() ?? "",
    team_size: teamSize,
    prize_pool: input.prize_pool?.trim() ?? "",
    theme: input.theme?.trim() ?? "",
    idea: input.idea?.trim() ?? "",
    notes: input.notes?.trim() ?? "",
    project_id: input.project_id ?? null,
    deleted_at: null,
    created_at: ts,
    updated_at: ts,
  };
  writeDb({ ...db, hackathons: [hackathon, ...db.hackathons] });
  return hackathon;
}

export function updateHackathon(
  id: string,
  patch: Partial<Omit<HackathonRecord, "id" | "created_at">>
): HackathonRecord | null {
  const db = readDb();
  const existing = db.hackathons.find((h) => h.id === id);
  if (!existing) return null;
  const nextSize =
    patch.team_size !== undefined
      ? Math.min(20, Math.max(1, Math.round(Number(patch.team_size) || 1)))
      : existing.team_size;
  const updated: HackathonRecord = {
    ...existing,
    ...patch,
    name: patch.name !== undefined ? patch.name.trim() : existing.name,
    team_size: nextSize,
    updated_at: nowIso(),
  };
  writeDb({
    ...db,
    hackathons: db.hackathons.map((h) => (h.id === id ? updated : h)),
  });
  return updated;
}

export function softDeleteHackathon(id: string): void {
  const db = readDb();
  const ts = nowIso();
  writeDb({
    ...db,
    hackathons: db.hackathons.map((h) =>
      h.id === id ? { ...h, deleted_at: ts, updated_at: ts } : h
    ),
  });
}

// -----------------------------------------------------------------------------
// Trash Recovery & Permanent Delete
// -----------------------------------------------------------------------------
export type TrashEntityType =
  | "folder"
  | "task"
  | "inbox"
  | "note"
  | "project"
  | "subject"
  | "chapter"
  | "study_topic"
  | "calendar_event"
  | "hackathon";

export function restoreItem(type: TrashEntityType, id: string): void {
  const db = readDb();
  const ts = nowIso();
  if (type === "folder") {
    const activeIds = new Set(
      db.folders.filter((f) => !f.deleted_at).map((f) => f.id)
    );
    writeDb({
      ...db,
      folders: db.folders.map((f) => {
        if (f.id !== id) return f;
        // Reparent to root if original parent is deleted or purged so restored folder stays visible.
        const parentId =
          f.parent_id && activeIds.has(f.parent_id) ? f.parent_id : null;
        return { ...f, parent_id: parentId, deleted_at: null, updated_at: ts };
      }),
    });
  } else if (type === "task") {
    writeDb({
      ...db,
      tasks: db.tasks.map((t) =>
        t.id === id ? { ...t, deleted_at: null, updated_at: ts } : t
      ),
    });
  } else if (type === "inbox") {
    writeDb({
      ...db,
      inbox: db.inbox.map((i) =>
        i.id === id ? { ...i, deleted_at: null, updated_at: ts } : i
      ),
    });
  } else if (type === "project") {
    writeDb({
      ...db,
      projects: db.projects.map((p) =>
        p.id === id ? { ...p, deleted_at: null, updated_at: ts } : p
      ),
    });
  } else if (type === "subject") {
    const chapterIds = new Set(
      db.chapters.filter((c) => c.subject_id === id).map((c) => c.id)
    );
    writeDb({
      ...db,
      subjects: db.subjects.map((s) =>
        s.id === id ? { ...s, deleted_at: null, updated_at: ts } : s
      ),
      chapters: db.chapters.map((c) =>
        chapterIds.has(c.id) ? { ...c, deleted_at: null, updated_at: ts } : c
      ),
      study_topics: db.study_topics.map((t) =>
        chapterIds.has(t.chapter_id)
          ? { ...t, deleted_at: null, updated_at: ts }
          : t
      ),
    });
  } else if (type === "chapter") {
    const chapter = db.chapters.find((c) => c.id === id);
    writeDb({
      ...db,
      subjects: chapter
        ? db.subjects.map((s) =>
            s.id === chapter.subject_id && s.deleted_at
              ? { ...s, deleted_at: null, updated_at: ts }
              : s
          )
        : db.subjects,
      chapters: db.chapters.map((c) =>
        c.id === id ? { ...c, deleted_at: null, updated_at: ts } : c
      ),
      study_topics: db.study_topics.map((t) =>
        t.chapter_id === id ? { ...t, deleted_at: null, updated_at: ts } : t
      ),
    });
  } else if (type === "study_topic") {
    const topic = db.study_topics.find((t) => t.id === id);
    const parentChapter = topic
      ? db.chapters.find((c) => c.id === topic.chapter_id)
      : null;
    writeDb({
      ...db,
      subjects: parentChapter
        ? db.subjects.map((s) =>
            s.id === parentChapter.subject_id && s.deleted_at
              ? { ...s, deleted_at: null, updated_at: ts }
              : s
          )
        : db.subjects,
      chapters: parentChapter
        ? db.chapters.map((c) =>
            c.id === parentChapter.id && c.deleted_at
              ? { ...c, deleted_at: null, updated_at: ts }
              : c
          )
        : db.chapters,
      study_topics: db.study_topics.map((t) =>
        t.id === id ? { ...t, deleted_at: null, updated_at: ts } : t
      ),
    });
  } else if (type === "calendar_event") {
    writeDb({
      ...db,
      calendar_events: db.calendar_events.map((e) =>
        e.id === id ? { ...e, deleted_at: null, updated_at: ts } : e
      ),
    });
  } else if (type === "hackathon") {
    writeDb({
      ...db,
      hackathons: db.hackathons.map((h) =>
        h.id === id ? { ...h, deleted_at: null, updated_at: ts } : h
      ),
    });
  } else {
    writeDb({
      ...db,
      notes: db.notes.map((n) =>
        n.id === id ? { ...n, deleted_at: null, updated_at: ts } : n
      ),
    });
  }
}

export function permanentlyDeleteItem(type: TrashEntityType, id: string): void {
  const db = readDb();
  if (type === "folder") {
    writeDb({
      ...db,
      folders: db.folders
        .filter((f) => f.id !== id)
        .map((f) => (f.parent_id === id ? { ...f, parent_id: null } : f)),
      tasks: db.tasks.map((t) =>
        t.folder_id === id ? { ...t, folder_id: null } : t
      ),
      inbox: db.inbox.map((i) =>
        i.folder_id === id ? { ...i, folder_id: null } : i
      ),
      notes: db.notes.map((n) =>
        n.folder_id === id ? { ...n, folder_id: null } : n
      ),
      projects: db.projects.map((p) =>
        p.folder_id === id ? { ...p, folder_id: null } : p
      ),
      subjects: db.subjects.map((s) =>
        s.folder_id === id ? { ...s, folder_id: null } : s
      ),
      calendar_events: db.calendar_events.map((e) =>
        e.folder_id === id ? { ...e, folder_id: null } : e
      ),
    });
  } else if (type === "task") {
    writeDb({
      ...db,
      tasks: db.tasks.filter((t) => t.id !== id),
      calendar_events: db.calendar_events.map((e) =>
        e.task_id === id ? { ...e, task_id: null } : e
      ),
    });
  } else if (type === "inbox") {
    writeDb({ ...db, inbox: db.inbox.filter((i) => i.id !== id) });
  } else if (type === "project") {
    writeDb({
      ...db,
      projects: db.projects.filter((p) => p.id !== id),
      tasks: db.tasks.map((t) =>
        t.project_id === id ? { ...t, project_id: null } : t
      ),
      notes: db.notes.map((n) =>
        n.project_id === id ? { ...n, project_id: null } : n
      ),
      calendar_events: db.calendar_events.map((e) =>
        e.project_id === id ? { ...e, project_id: null } : e
      ),
      hackathons: db.hackathons.map((h) =>
        h.project_id === id ? { ...h, project_id: null } : h
      ),
    });
  } else if (type === "subject") {
    const chIds = new Set(
      db.chapters.filter((c) => c.subject_id === id).map((c) => c.id)
    );
    writeDb({
      ...db,
      subjects: db.subjects.filter((s) => s.id !== id),
      chapters: db.chapters.filter((c) => c.subject_id !== id),
      study_topics: db.study_topics.filter((t) => !chIds.has(t.chapter_id)),
      study_sessions: db.study_sessions.map((s) =>
        s.subject_id === id ? { ...s, subject_id: null } : s
      ),
    });
  } else if (type === "chapter") {
    writeDb({
      ...db,
      chapters: db.chapters.filter((c) => c.id !== id),
      study_topics: db.study_topics.filter((t) => t.chapter_id !== id),
    });
  } else if (type === "study_topic") {
    writeDb({
      ...db,
      study_topics: db.study_topics.filter((t) => t.id !== id),
    });
  } else if (type === "calendar_event") {
    writeDb({
      ...db,
      calendar_events: db.calendar_events.filter((e) => e.id !== id),
    });
  } else if (type === "hackathon") {
    writeDb({
      ...db,
      hackathons: db.hackathons.filter((h) => h.id !== id),
    });
  } else {
    writeDb({ ...db, notes: db.notes.filter((n) => n.id !== id) });
  }
}
