import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  calculateHabitStreak,
  calculateProjectProgress,
  calculateStudyProgress,
  convertInboxItem,
  createFolder,
  createHackathon,
  createInboxItem,
  createNote,
  createProject,
  createTask,
  EMPTY_LOCAL_DB,
  permanentlyDeleteItem,
  readDb,
  restoreItem,
  softDeleteHackathon,
  softDeleteTask,
  updateFolder,
  updateHackathon,
  updateNote,
  updateTask,
  wouldCreateFolderCycle,
  writeDb,
} from "@/lib/storage/local-store";
import type { FolderRecord, HabitLogRecord } from "@/lib/storage/types";
import type { ProjectStatus } from "@/types/dayflow";

function installMockWindow() {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
  const mockWindow = {
    localStorage: mockLocalStorage,
    dispatchEvent: vi.fn(),
  };
  vi.stubGlobal("window", mockWindow);
  return mockLocalStorage;
}

describe("wouldCreateFolderCycle", () => {
  const base = (id: string, parent_id: string | null): FolderRecord => ({
    id,
    parent_id,
    name: id,
    icon: "folder",
    color: "#10b981",
    sort_order: 0,
    deleted_at: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  });

  it("allows moving a folder to root", () => {
    const folders = [base("a", null), base("b", "a")];
    expect(wouldCreateFolderCycle(folders, "b", null)).toBe(false);
  });

  it("blocks self-parenting and direct/indirect cycles", () => {
    const folders = [base("a", null), base("b", "a"), base("c", "b")];
    expect(wouldCreateFolderCycle(folders, "a", "a")).toBe(true);
    expect(wouldCreateFolderCycle(folders, "a", "b")).toBe(true);
    expect(wouldCreateFolderCycle(folders, "a", "c")).toBe(true);
  });

  it("allows moving a folder under an unrelated branch", () => {
    const folders = [base("a", null), base("b", "a"), base("x", null)];
    expect(wouldCreateFolderCycle(folders, "b", "x")).toBe(false);
  });
});

describe("calculateHabitStreak", () => {
  const log = (habit_id: string, log_date: string, completed = true): HabitLogRecord => ({
    id: `${habit_id}-${log_date}`,
    habit_id,
    log_date,
    completed,
  });

  it("counts consecutive days ending today", () => {
    const ref = new Date(2026, 11, 25);
    const logs = [
      log("h1", "2026-12-25"),
      log("h1", "2026-12-24"),
      log("h1", "2026-12-23"),
      log("h1", "2026-12-21"),
      log("h2", "2026-12-22"),
    ];
    expect(calculateHabitStreak("h1", logs, ref)).toBe(3);
  });

  it("preserves streak when today is not yet completed but yesterday was", () => {
    const ref = new Date(2026, 11, 25);
    const logs = [log("h1", "2026-12-24"), log("h1", "2026-12-23")];
    expect(calculateHabitStreak("h1", logs, ref)).toBe(2);
  });

  it("returns 0 when both today and yesterday are missing or incomplete", () => {
    const ref = new Date(2026, 11, 25);
    const logs = [log("h1", "2026-12-24", false), log("h1", "2026-12-22", true)];
    expect(calculateHabitStreak("h1", logs, ref)).toBe(0);
  });
});

describe("local-store CRUD & concurrency", () => {
  beforeEach(() => {
    installMockWindow();
    writeDb(EMPTY_LOCAL_DB);
  });

  it("rejects circular folder reparenting via updateFolder", () => {
    const parent = createFolder({ name: "Parent" });
    const child = createFolder({ name: "Child", parent_id: parent.id });
    const res = updateFolder(parent.id, { parent_id: child.id });
    expect(res.ok).toBe(false);
  });

  it("computes auto project progress excluding future features and deleted tasks", () => {
    const project = createProject({
      name: "DAYFLOW",
      status: "in_progress",
    });
    const db = readDb();
    db.projects[0].features = [
      { id: "f1", title: "Auth", description: "", bucket: "completed", priority: "high" },
      { id: "f2", title: "Search", description: "", bucket: "remaining", priority: "medium" },
      { id: "f3", title: "AI", description: "", bucket: "future", priority: "low" },
    ];
    writeDb(db);

    const t1 = createTask({ title: "Build UI", project_id: project.id, status: "completed" });
    createTask({ title: "Write tests", project_id: project.id, status: "not_started" });
    const tDeleted = createTask({ title: "Old task", project_id: project.id, status: "not_started" });
    softDeleteTask(tDeleted.id);

    const refreshed = readDb();
    const proj = refreshed.projects.find((p) => p.id === project.id)!;
    // Completed: f1 + t1 (2). Total: f1 + f2 + t1 + t2 (4) -> 50%
    expect(calculateProjectProgress(proj, refreshed.tasks)).toBe(50);

    // Manual override clamps 0..100
    proj.progress_mode = "manual";
    proj.manual_progress = 130;
    expect(calculateProjectProgress(proj, refreshed.tasks)).toBe(100);
    expect(t1.completed_at).not.toBeNull();
  });

  it("includes milestones and completed status in auto project progress", () => {
    const project = createProject({
      name: "Milestone Test",
      status: "in_progress",
    });
    const db = readDb();
    const target = db.projects.find((p) => p.id === project.id)!;
    target.milestones = [
      { id: "m1", title: "Spec", due_date: null, is_completed: true },
      { id: "m2", title: "Launch", due_date: null, is_completed: false },
    ];
    writeDb(db);

    expect(calculateProjectProgress(target, [])).toBe(50);

    target.milestones[1].is_completed = true;
    expect(calculateProjectProgress(target, [])).toBe(100);

    // Empty project progress tracks every lifecycle stage
    const expectedByStatus: Array<[ProjectStatus, number]> = [
      ["not_started", 0],
      ["planning", 10],
      ["on_hold", 25],
      ["pending", 30],
      ["in_progress", 50],
      ["testing", 75],
      ["ready_to_deploy", 90],
      ["deployed", 95],
      ["completed", 100],
    ];
    for (const [status, expected] of expectedByStatus) {
      const p = createProject({ name: `Stage ${status}`, status });
      expect(calculateProjectProgress(p, []), status).toBe(expected);
    }
  });

  it("credits in-progress tasks, subtasks, and study stages before completion", () => {
    const project = createProject({ name: "Partial", status: "not_started" });
    const tInProgress = createTask({
      title: "API",
      project_id: project.id,
      status: "in_progress",
    });
    const tPending = createTask({
      title: "Docs",
      project_id: project.id,
      status: "pending",
    });
    // (0.5 + 0.25) / 2 = 0.375 -> 38%
    expect(calculateProjectProgress(project, [tInProgress, tPending])).toBe(38);

    // Ready to deploy project with an unstarted follow-up task still reflects stage progress (90%)
    const readyProject = createProject({
      name: "Ready App",
      status: "ready_to_deploy",
    });
    const tFollowUp = createTask({
      title: "Final check",
      project_id: readyProject.id,
      status: "not_started",
    });
    expect(calculateProjectProgress(readyProject, [tFollowUp])).toBe(90);

    // Completing the only task on a ready-to-deploy project reaches 100%
    expect(
      calculateProjectProgress(readyProject, [
        { ...tFollowUp, status: "completed" },
      ])
    ).toBe(100);

    // Subtask progress overrides raw status when subtasks exist
    const tWithSubs = {
      ...tInProgress,
      subtasks: [
        { id: "s1", title: "Step 1", is_completed: true },
        { id: "s2", title: "Step 2", is_completed: true },
        { id: "s3", title: "Step 3", is_completed: false },
        { id: "s4", title: "Step 4", is_completed: false },
      ],
    };
    expect(calculateProjectProgress(project, [tWithSubs])).toBe(50);

    // Study topic stages give intermediate credit
    expect(
      calculateStudyProgress([
        {
          id: "st1",
          chapter_id: "c1",
          parent_topic_id: null,
          title: "Trees",
          description: "",
          notes: "",
          important_questions: [],
          reference_links: [],
          status: "learning",
          priority: "medium",
          revision_date: null,
          practice_progress: 0,
          remarks: "",
          deleted_at: null,
          created_at: "",
          updated_at: "",
        },
        {
          id: "st2",
          chapter_id: "c1",
          parent_topic_id: null,
          title: "Graphs",
          description: "",
          notes: "",
          important_questions: [],
          reference_links: [],
          status: "revision_pending",
          priority: "medium",
          revision_date: null,
          practice_progress: 0,
          remarks: "",
          deleted_at: null,
          created_at: "",
          updated_at: "",
        },
      ])
    ).toBe(53); // (0.25 + 0.8) / 2 = 0.525 -> 53%
  });

  it("detects optimistic concurrency version conflicts on notes", () => {
    const note = createNote({ title: "Draft", content: "v1" });
    const first = updateNote(note.id, { content: "v2" }, note.version);
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.note.version).toBe(2);
    }
    const stale = updateNote(note.id, { content: "stale overwrite" }, 1);
    expect(stale.ok).toBe(false);
    if (!stale.ok && stale.conflict) {
      expect(stale.serverNote.content).toBe("v2");
    }
  });

  it("converts inbox items into task, note, project, and study topic", () => {
    const i1 = createInboxItem({ title: "Ship Phase 5" });
    const i2 = createInboxItem({ title: "Architecture note" });
    const i3 = createInboxItem({ title: "AI Stock Analyst" });
    const i4 = createInboxItem({ title: "Binary Trees" });

    expect(convertInboxItem(i1.id, "task")?.createdId).toBeTruthy();
    expect(convertInboxItem(i2.id, "note")?.createdId).toBeTruthy();
    expect(convertInboxItem(i3.id, "project")?.createdId).toBeTruthy();
    expect(convertInboxItem(i4.id, "study_topic")?.createdId).toBeTruthy();

    const db = readDb();
    expect(db.tasks).toHaveLength(1);
    expect(db.notes).toHaveLength(1);
    expect(db.projects).toHaveLength(1);
    expect(db.study_topics).toHaveLength(1);
    expect(db.inbox.every((item) => item.status === "processed")).toBe(true);
  });

  it("supports soft delete, restore, and permanent delete", () => {
    const task = createTask({ title: "Temporary task" });
    softDeleteTask(task.id);
    expect(readDb().tasks[0].deleted_at).not.toBeNull();

    restoreItem("task", task.id);
    expect(readDb().tasks[0].deleted_at).toBeNull();

    updateTask(task.id, { status: "completed" });
    expect(readDb().tasks[0].completed_at).not.toBeNull();

    permanentlyDeleteItem("task", task.id);
    expect(readDb().tasks).toHaveLength(0);
  });

  it("supports hackathon CRUD, soft delete, restore, permanent delete, and project FK cleanup", () => {
    const project = createProject({ name: "Hack Build" });
    const h = createHackathon({
      name: "Smart India Hackathon",
      organizer: "MoE",
      mode: "hybrid",
      team_size: 25,
      project_id: project.id,
      registration_deadline: "2027-01-15",
      start_date: "2027-02-01",
    });

    expect(h.team_size).toBe(20); // clamped to 1..20
    expect(h.status).toBe("interested");

    const updated = updateHackathon(h.id, { status: "registered", team_name: "ByteForce" });
    expect(updated?.status).toBe("registered");
    expect(updated?.team_name).toBe("ByteForce");

    softDeleteHackathon(h.id);
    expect(readDb().hackathons[0].deleted_at).not.toBeNull();

    restoreItem("hackathon", h.id);
    expect(readDb().hackathons[0].deleted_at).toBeNull();

    permanentlyDeleteItem("project", project.id);
    expect(readDb().hackathons[0].project_id).toBeNull();

    permanentlyDeleteItem("hackathon", h.id);
    expect(readDb().hackathons).toHaveLength(0);
  });
});
