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
  };

  return NextResponse.json(
    { workspace: payload },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PUT(request: Request) {
  const rl = checkRateLimit(`workspace-put:${getClientIp(request)}`, 60, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const authResult = await requireUser();
  if ("error" in authResult) return authResult.error;
  const { userId } = authResult;

  let rawText: string;
  let rawJson: unknown;
  try {
    rawText = await request.text();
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

  const profileBytes = await getUserStoredBytes(userId, {
    excludeWorkspace: true,
  });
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
  ];

  if (Array.isArray(body.folders) && body.folders.length > 0) {
    queries.push(
      db.insert(folders).values(
        body.folders.map((r) => ({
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
  if (Array.isArray(body.projects) && body.projects.length > 0) {
    queries.push(
      db.insert(projects).values(
        body.projects.map((r) => ({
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
  if (Array.isArray(body.tasks) && body.tasks.length > 0) {
    queries.push(
      db.insert(tasks).values(
        body.tasks.map((r) => ({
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
  if (Array.isArray(body.inbox) && body.inbox.length > 0) {
    queries.push(
      db.insert(inboxItems).values(
        body.inbox.map((r) => ({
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
  if (Array.isArray(body.notes) && body.notes.length > 0) {
    queries.push(
      db.insert(notes).values(
        body.notes.map((r) => ({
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
  if (Array.isArray(body.subjects) && body.subjects.length > 0) {
    queries.push(
      db.insert(subjects).values(
        body.subjects.map((r) => ({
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
  if (Array.isArray(body.chapters) && body.chapters.length > 0) {
    queries.push(
      db.insert(chapters).values(
        body.chapters.map((r) => ({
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
  if (Array.isArray(body.study_topics) && body.study_topics.length > 0) {
    queries.push(
      db.insert(studyTopics).values(
        body.study_topics.map((r) => ({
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
  if (Array.isArray(body.study_sessions) && body.study_sessions.length > 0) {
    queries.push(
      db.insert(studySessions).values(
        body.study_sessions.map((r) => ({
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
  if (Array.isArray(body.calendar_events) && body.calendar_events.length > 0) {
    queries.push(
      db.insert(calendarEvents).values(
        body.calendar_events.map((r) => ({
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
  if (Array.isArray(body.goals) && body.goals.length > 0) {
    queries.push(
      db.insert(goals).values(
        body.goals.map((r) => ({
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
  if (Array.isArray(body.habits) && body.habits.length > 0) {
    queries.push(
      db.insert(habits).values(
        body.habits.map((r) => ({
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
  if (Array.isArray(body.habit_logs) && body.habit_logs.length > 0) {
    queries.push(
      db.insert(habitLogs).values(
        body.habit_logs.map((r) => ({
          id: r.id,
          userId,
          habitId: r.habit_id,
          logDate: r.log_date,
          completed: r.completed,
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
