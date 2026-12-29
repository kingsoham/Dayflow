import { headers } from "next/headers";
import { NextResponse } from "next/server";
import type { BatchItem } from "drizzle-orm/batch";
import { eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import {
  calendarEvents,
  chapters,
  folders,
  goals,
  hackathons,
  habitLogs,
  habits,
  inboxItems,
  notes,
  projects,
  studySessions,
  studyTopics,
  subjects,
  tasks,
} from "@/db/schema";
import { getAuth } from "@/lib/auth";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security/rate-limit";
import {
  MAX_USER_STORAGE_BYTES,
  calculateUtf8Bytes,
  formatBytes,
} from "@/lib/storage/quota";
import { getUserStoredBytes } from "@/lib/storage/server-quota";
import { workspaceApiBodySchema } from "@/lib/validation/api-schemas";
import type { LocalDatabase } from "@/lib/storage/types";

export const runtime = "nodejs";

async function requireUser() {
  if (!isDatabaseConfigured()) {
    return { error: NextResponse.json({ error: "Database not configured" }, { status: 503 }) };
  }
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { userId: session.user.id };
}

export async function GET() {
  const authResult = await requireUser();
  if ("error" in authResult) return authResult.error;
  const { userId } = authResult;
  const db = getDb();

  let folderRows;
  let taskRows;
  let inboxRows;
  let noteRows;
  let projectRows;
  let subjectRows;
  let chapterRows;
  let topicRows;
  let sessionRows;
  let eventRows;
  let goalRows;
  let habitRows;
  let logRows;
  let hackathonRows;

  try {
    [
      folderRows,
      taskRows,
      inboxRows,
      noteRows,
      projectRows,
      subjectRows,
      chapterRows,
      topicRows,
      sessionRows,
      eventRows,
      goalRows,
      habitRows,
      logRows,
      hackathonRows,
    ] = await Promise.all([
      db.select().from(folders).where(eq(folders.userId, userId)),
      db.select().from(tasks).where(eq(tasks.userId, userId)),
      db.select().from(inboxItems).where(eq(inboxItems.userId, userId)),
      db.select().from(notes).where(eq(notes.userId, userId)),
      db.select().from(projects).where(eq(projects.userId, userId)),
      db.select().from(subjects).where(eq(subjects.userId, userId)),
      db.select().from(chapters).where(eq(chapters.userId, userId)),
      db.select().from(studyTopics).where(eq(studyTopics.userId, userId)),
      db.select().from(studySessions).where(eq(studySessions.userId, userId)),
      db.select().from(calendarEvents).where(eq(calendarEvents.userId, userId)),
      db.select().from(goals).where(eq(goals.userId, userId)),
      db.select().from(habits).where(eq(habits.userId, userId)),
      db.select().from(habitLogs).where(eq(habitLogs.userId, userId)),
      db.select().from(hackathons).where(eq(hackathons.userId, userId)),
    ]);
  } catch {
    return NextResponse.json(
      { error: "Unable to load workspace." },
      { status: 500 }
    );
  }

  const payload: LocalDatabase = {
    folders: folderRows.map((r) => ({
      id: r.id,
      parent_id: r.parentId,
      name: r.name,
      icon: r.icon,
      color: r.color,
      sort_order: r.sortOrder,
      deleted_at: r.deletedAt,
      created_at: r.createdAt,
      updated_at: r.updatedAt,
    })),
    tasks: taskRows.map((r) => ({
      id: r.id,
      folder_id: r.folderId,
      project_id: r.projectId,
      title: r.title,
      description: r.description,
      notes: r.notes,
      category: r.category,
      due_date: r.dueDate,
      priority: r.priority as LocalDatabase["tasks"][number]["priority"],
      status: r.status as LocalDatabase["tasks"][number]["status"],
      subtasks: r.subtasks,
      sort_order: r.sortOrder,
      completed_at: r.completedAt,
      deleted_at: r.deletedAt,
      created_at: r.createdAt,
      updated_at: r.updatedAt,
    })),
    inbox: inboxRows.map((r) => ({
      id: r.id,
      folder_id: r.folderId,
      title: r.title,
      description: r.description,
      priority: r.priority as LocalDatabase["inbox"][number]["priority"],
      due_date: r.dueDate,
      status: r.status as LocalDatabase["inbox"][number]["status"],
      converted_type: r.convertedType as LocalDatabase["inbox"][number]["converted_type"],
      converted_id: r.convertedId,
      deleted_at: r.deletedAt,
      created_at: r.createdAt,
      updated_at: r.updatedAt,
    })),
    notes: noteRows.map((r) => ({
      id: r.id,
      folder_id: r.folderId,
      project_id: r.projectId,
      title: r.title,
      content: r.content,
      checklist: r.checklist,
      color: r.color as LocalDatabase["notes"][number]["color"],
      labels: r.labels,
      is_pinned: r.isPinned,
      is_archived: r.isArchived,
      version: r.version,
      deleted_at: r.deletedAt,
      created_at: r.createdAt,
      updated_at: r.updatedAt,
    })),
    projects: projectRows.map((r) => ({
      id: r.id,
      folder_id: r.folderId,
      name: r.name,
      description: r.description,
      goals: r.goals,
      icon: r.icon,
      tech_stack: r.techStack,
      start_date: r.startDate,
      deadline: r.deadline,
      status: r.status as LocalDatabase["projects"][number]["status"],
      progress_mode: r.progressMode as "auto" | "manual",
      manual_progress: r.manualProgress,
      github_url: r.githubUrl,
      live_url: r.liveUrl,
      docs_url: r.docsUrl,
      notes: r.notes,
      milestones: r.milestones,
      features: r.features,
      issues: r.issues,
      activity: r.activity,
      deleted_at: r.deletedAt,
      created_at: r.createdAt,
      updated_at: r.updatedAt,
    })),
    subjects: subjectRows.map((r) => ({
      id: r.id,
      folder_id: r.folderId,
      name: r.name,
      description: r.description,
      color: r.color,
      exam_date: r.examDate,
      deleted_at: r.deletedAt,
      created_at: r.createdAt,
      updated_at: r.updatedAt,
    })),
    chapters: chapterRows.map((r) => ({
      id: r.id,
      subject_id: r.subjectId,
      title: r.title,
      description: r.description,
      deleted_at: r.deletedAt,
      created_at: r.createdAt,
      updated_at: r.updatedAt,
    })),
    study_topics: topicRows.map((r) => ({
      id: r.id,
      chapter_id: r.chapterId,
      parent_topic_id: r.parentTopicId,
      title: r.title,
      description: r.description,
      notes: r.notes,
      important_questions: r.importantQuestions,
      reference_links: r.referenceLinks,
      status: r.status as LocalDatabase["study_topics"][number]["status"],
      priority: r.priority as LocalDatabase["study_topics"][number]["priority"],
      revision_date: r.revisionDate,
      practice_progress: r.practiceProgress,
      remarks: r.remarks,
      deleted_at: r.deletedAt,
      created_at: r.createdAt,
      updated_at: r.updatedAt,
    })),
    study_sessions: sessionRows.map((r) => ({
      id: r.id,
      subject_id: r.subjectId,
      duration_minutes: r.durationMinutes,
      notes: r.notes,
      created_at: r.createdAt,
    })),
    calendar_events: eventRows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      event_date: r.eventDate,
      start_time: r.startTime,
      end_time: r.endTime,
      category: r.category as LocalDatabase["calendar_events"][number]["category"],
      priority: r.priority as LocalDatabase["calendar_events"][number]["priority"],
      folder_id: r.folderId,
      project_id: r.projectId,
      task_id: r.taskId,
      deleted_at: r.deletedAt,
      created_at: r.createdAt,
      updated_at: r.updatedAt,
    })),
    goals: goalRows.map((r) => ({
      id: r.id,
      title: r.title,
      scope: r.scope as LocalDatabase["goals"][number]["scope"],
      target_value: r.targetValue,
      current_value: r.currentValue,
      unit: r.unit,
      period_start: r.periodStart,
      period_end: r.periodEnd,
      is_completed: r.isCompleted,
      created_at: r.createdAt,
      updated_at: r.updatedAt,
    })),
    habits: habitRows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      color: r.color,
      target_per_week: r.targetPerWeek,
      is_archived: r.isArchived,
      created_at: r.createdAt,
      updated_at: r.updatedAt,
    })),
    habit_logs: logRows.map((r) => ({
      id: r.id,
      habit_id: r.habitId,
      log_date: r.logDate,
      completed: r.completed,
    })),
    hackathons: hackathonRows.map((r) => ({
      id: r.id,
      name: r.name,
      organizer: r.organizer,
      platform_url: r.platformUrl,
      mode: r.mode as LocalDatabase["hackathons"][number]["mode"],
      location: r.location,
      status: r.status as LocalDatabase["hackathons"][number]["status"],
      registration_deadline: r.registrationDeadline,
      start_date: r.startDate,
      end_date: r.endDate,
      team_name: r.teamName,
      team_size: r.teamSize,
      prize_pool: r.prizePool,
      theme: r.theme,
      idea: r.idea,
      notes: r.notes,
      project_id: r.projectId,
      deleted_at: r.deletedAt,
      created_at: r.createdAt,
      updated_at: r.updatedAt,
    })),
  };

  return NextResponse.json(
    { workspace: payload },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PUT(request: Request) {
  const authResult = await requireUser();
  if ("error" in authResult) return authResult.error;
  const { userId } = authResult;

  const rl = checkRateLimit(
    `workspace-put:${userId}:${getClientIp(request)}`,
    60,
    60_000
  );
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const declaredLen = Number(request.headers.get("content-length") ?? "0");
  if (declaredLen > 25 * 1024 * 1024) {
    return NextResponse.json(
      { error: "Payload too large for a single sync request." },
      { status: 413 }
    );
  }

  let rawText: string;
  let rawJson: unknown;
  try {
    rawText = await request.text();
    if (calculateUtf8Bytes(rawText) > 25 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Payload too large for a single sync request." },
        { status: 413 }
      );
    }
    rawJson = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const validated = workspaceApiBodySchema.safeParse(rawJson);
  if (!validated.success) {
    return NextResponse.json(
      { error: "Invalid workspace data payload." },
      { status: 400 }
    );
  }
  const body = validated.data as unknown as LocalDatabase;

  // Enforce hard 500 MB per-user storage cap before modifying any rows.
  const incomingWorkspaceBytes = calculateUtf8Bytes(rawText);
  if (incomingWorkspaceBytes > MAX_USER_STORAGE_BYTES) {
    return NextResponse.json(
      {
        error: `Storage limit exceeded (${formatBytes(incomingWorkspaceBytes)} / ${formatBytes(MAX_USER_STORAGE_BYTES)}). Delete older items or attachments to save.`,
        code: "STORAGE_LIMIT_EXCEEDED",
        usedBytes: incomingWorkspaceBytes,
        limitBytes: MAX_USER_STORAGE_BYTES,
      },
      { status: 413 }
    );
  }

  let profileBytes = 0;
  try {
    profileBytes = await getUserStoredBytes(userId, {
      excludeWorkspace: true,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to verify storage quota." },
      { status: 500 }
    );
  }
  const totalBytes = profileBytes + incomingWorkspaceBytes;
  if (totalBytes > MAX_USER_STORAGE_BYTES) {
    return NextResponse.json(
      {
        error: `Storage limit exceeded (${formatBytes(totalBytes)} / ${formatBytes(MAX_USER_STORAGE_BYTES)}). Delete older items or reduce avatar size to save.`,
        code: "STORAGE_LIMIT_EXCEEDED",
        usedBytes: totalBytes,
        limitBytes: MAX_USER_STORAGE_BYTES,
      },
      { status: 413 }
    );
  }

  const db = getDb();

  function dedupeById<T extends { id: string }>(rows: T[]): T[] {
    const seen = new Set<string>();
    const out: T[] = [];
    for (const r of rows) {
      if (seen.has(r.id)) continue;
      seen.add(r.id);
      out.push(r);
    }
    return out;
  }

  function dedupeHabitLogs(
    rows: LocalDatabase["habit_logs"]
  ): LocalDatabase["habit_logs"] {
    const seenIds = new Set<string>();
    const seenKeys = new Set<string>();
    const out: LocalDatabase["habit_logs"] = [];
    for (const r of rows) {
      const k = `${r.habit_id}::${r.log_date}`;
      if (seenIds.has(r.id) || seenKeys.has(k)) continue;
      seenIds.add(r.id);
      seenKeys.add(k);
      out.push(r);
    }
    return out;
  }

  function chunk<T>(rows: T[], size = 400): T[][] {
    const result: T[][] = [];
    for (let i = 0; i < rows.length; i += size) {
      result.push(rows.slice(i, i + size));
    }
    return result;
  }

  // Replace only this authenticated user's rows inside a single atomic DB batch.
  const queries: BatchItem<"pg">[] = [
    db.delete(folders).where(eq(folders.userId, userId)),
    db.delete(tasks).where(eq(tasks.userId, userId)),
    db.delete(inboxItems).where(eq(inboxItems.userId, userId)),
    db.delete(notes).where(eq(notes.userId, userId)),
    db.delete(projects).where(eq(projects.userId, userId)),
    db.delete(subjects).where(eq(subjects.userId, userId)),
    db.delete(chapters).where(eq(chapters.userId, userId)),
    db.delete(studyTopics).where(eq(studyTopics.userId, userId)),
    db.delete(studySessions).where(eq(studySessions.userId, userId)),
    db.delete(calendarEvents).where(eq(calendarEvents.userId, userId)),
    db.delete(goals).where(eq(goals.userId, userId)),
    db.delete(habits).where(eq(habits.userId, userId)),
    db.delete(habitLogs).where(eq(habitLogs.userId, userId)),
    db.delete(hackathons).where(eq(hackathons.userId, userId)),
  ];

  for (const part of chunk(dedupeById(body.folders))) {
    queries.push(
      db.insert(folders).values(
        part.map((r) => ({
          id: r.id,
          userId,
          parentId: r.parent_id,
          name: r.name,
          icon: r.icon,
          color: r.color,
          sortOrder: r.sort_order,
          deletedAt: r.deleted_at,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        }))
      )
    );
  }
  for (const part of chunk(dedupeById(body.projects))) {
    queries.push(
      db.insert(projects).values(
        part.map((r) => ({
          id: r.id,
          userId,
          folderId: r.folder_id,
          name: r.name,
          description: r.description,
          goals: r.goals,
          icon: r.icon,
          techStack: r.tech_stack ?? [],
          startDate: r.start_date,
          deadline: r.deadline,
          status: r.status,
          progressMode: r.progress_mode,
          manualProgress: r.manual_progress,
          githubUrl: r.github_url,
          liveUrl: r.live_url,
          docsUrl: r.docs_url,
          notes: r.notes,
          milestones: r.milestones ?? [],
          features: r.features ?? [],
          issues: r.issues ?? [],
          activity: r.activity ?? [],
          deletedAt: r.deleted_at,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        }))
      )
    );
  }
  for (const part of chunk(dedupeById(body.tasks))) {
    queries.push(
      db.insert(tasks).values(
        part.map((r) => ({
          id: r.id,
          userId,
          folderId: r.folder_id,
          projectId: r.project_id,
          title: r.title,
          description: r.description,
          notes: r.notes,
          category: r.category,
          dueDate: r.due_date,
          priority: r.priority,
          status: r.status,
          subtasks: r.subtasks ?? [],
          sortOrder: r.sort_order,
          completedAt: r.completed_at,
          deletedAt: r.deleted_at,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        }))
      )
    );
  }
  for (const part of chunk(dedupeById(body.inbox))) {
    queries.push(
      db.insert(inboxItems).values(
        part.map((r) => ({
          id: r.id,
          userId,
          folderId: r.folder_id,
          title: r.title,
          description: r.description,
          priority: r.priority,
          dueDate: r.due_date,
          status: r.status,
          convertedType: r.converted_type,
          convertedId: r.converted_id,
          deletedAt: r.deleted_at,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        }))
      )
    );
  }
  for (const part of chunk(dedupeById(body.notes))) {
    queries.push(
      db.insert(notes).values(
        part.map((r) => ({
          id: r.id,
          userId,
          folderId: r.folder_id,
          projectId: r.project_id,
          title: r.title,
          content: r.content,
          checklist: r.checklist ?? [],
          color: r.color,
          labels: r.labels ?? [],
          isPinned: r.is_pinned,
          isArchived: r.is_archived,
          version: r.version,
          deletedAt: r.deleted_at,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        }))
      )
    );
  }
  for (const part of chunk(dedupeById(body.subjects))) {
    queries.push(
      db.insert(subjects).values(
        part.map((r) => ({
          id: r.id,
          userId,
          folderId: r.folder_id,
          name: r.name,
          description: r.description,
          color: r.color,
          examDate: r.exam_date,
          deletedAt: r.deleted_at,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        }))
      )
    );
  }
  for (const part of chunk(dedupeById(body.chapters))) {
    queries.push(
      db.insert(chapters).values(
        part.map((r) => ({
          id: r.id,
          userId,
          subjectId: r.subject_id,
          title: r.title,
          description: r.description,
          deletedAt: r.deleted_at,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        }))
      )
    );
  }
  for (const part of chunk(dedupeById(body.study_topics))) {
    queries.push(
      db.insert(studyTopics).values(
        part.map((r) => ({
          id: r.id,
          userId,
          chapterId: r.chapter_id,
          parentTopicId: r.parent_topic_id,
          title: r.title,
          description: r.description,
          notes: r.notes,
          importantQuestions: r.important_questions ?? [],
          referenceLinks: r.reference_links ?? [],
          status: r.status,
          priority: r.priority,
          revisionDate: r.revision_date,
          practiceProgress: r.practice_progress,
          remarks: r.remarks,
          deletedAt: r.deleted_at,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        }))
      )
    );
  }
  for (const part of chunk(dedupeById(body.study_sessions))) {
    queries.push(
      db.insert(studySessions).values(
        part.map((r) => ({
          id: r.id,
          userId,
          subjectId: r.subject_id,
          durationMinutes: r.duration_minutes,
          notes: r.notes,
          createdAt: r.created_at,
        }))
      )
    );
  }
  for (const part of chunk(dedupeById(body.calendar_events))) {
    queries.push(
      db.insert(calendarEvents).values(
        part.map((r) => ({
          id: r.id,
          userId,
          title: r.title,
          description: r.description,
          eventDate: r.event_date,
          startTime: r.start_time,
          endTime: r.end_time,
          category: r.category,
          priority: r.priority,
          folderId: r.folder_id,
          projectId: r.project_id,
          taskId: r.task_id,
          deletedAt: r.deleted_at,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        }))
      )
    );
  }
  for (const part of chunk(dedupeById(body.goals))) {
    queries.push(
      db.insert(goals).values(
        part.map((r) => ({
          id: r.id,
          userId,
          title: r.title,
          scope: r.scope,
          targetValue: r.target_value,
          currentValue: r.current_value,
          unit: r.unit,
          periodStart: r.period_start,
          periodEnd: r.period_end,
          isCompleted: r.is_completed,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        }))
      )
    );
  }
  for (const part of chunk(dedupeById(body.habits))) {
    queries.push(
      db.insert(habits).values(
        part.map((r) => ({
          id: r.id,
          userId,
          title: r.title,
          description: r.description,
          color: r.color,
          targetPerWeek: r.target_per_week,
          isArchived: r.is_archived,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        }))
      )
    );
  }
  for (const part of chunk(dedupeHabitLogs(body.habit_logs))) {
    queries.push(
      db.insert(habitLogs).values(
        part.map((r) => ({
          id: r.id,
          userId,
          habitId: r.habit_id,
          logDate: r.log_date,
          completed: r.completed,
        }))
      )
    );
  }
  for (const part of chunk(dedupeById(body.hackathons ?? []))) {
    queries.push(
      db.insert(hackathons).values(
        part.map((r) => ({
          id: r.id,
          userId,
          name: r.name,
          organizer: r.organizer,
          platformUrl: r.platform_url,
          mode: r.mode,
          location: r.location,
          status: r.status,
          registrationDeadline: r.registration_deadline,
          startDate: r.start_date,
          endDate: r.end_date,
          teamName: r.team_name,
          teamSize: r.team_size,
          prizePool: r.prize_pool,
          theme: r.theme,
          idea: r.idea,
          notes: r.notes,
          projectId: r.project_id,
          deletedAt: r.deleted_at,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        }))
      )
    );
  }

  try {
    await db.batch(queries as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
  } catch {
    return NextResponse.json(
      { error: "Unable to save workspace." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, syncedAt: new Date().toISOString() });
}
