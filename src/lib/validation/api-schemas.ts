import { z } from "zod";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const AVATAR_DATA_URL_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export function isValidAvatarDataUrl(value: string | null | undefined): boolean {
  if (value === null || value === undefined || value === "") return true;
  if (!AVATAR_DATA_URL_RE.test(value)) return false;
  const base64 = value.split(",")[1] ?? "";
  const estimatedBytes = Math.floor((base64.length * 3) / 4);
  return estimatedBytes <= MAX_AVATAR_BYTES;
}

function isValidHttpUrlOrEmpty(v: string): boolean {
  if (v === "") return true;
  try {
    const parsed = new URL(v);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function isValidIanaTimezone(tz: string): boolean {
  if (!tz) return false;
  try {
    Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

const optionalUrl = z
  .string()
  .max(500)
  .refine(isValidHttpUrlOrEmpty, "URL must be a valid http:// or https:// address")
  .optional();

const urlOrEmpty = z
  .string()
  .max(1000)
  .refine(isValidHttpUrlOrEmpty, "URL must be a valid http:// or https:// address")
  .default("");

export const profilePatchSchema = z
  .object({
    displayName: z.string().trim().min(1).max(80).optional(),
    username: z.string().trim().max(40).optional(),
    email: z.string().trim().max(160).refine((v) => v === "" || z.string().email().safeParse(v).success, "Invalid email address").optional(),
    role: z
      .enum([
        "Student",
        "College Student",
        "Developer",
        "Freelancer",
        "Entrepreneur",
        "Professional",
        "Creator",
      ])
      .optional(),
    bio: z.string().max(1000).optional(),
    location: z.string().max(120).optional(),
    website: optionalUrl,
    github: optionalUrl,
    linkedin: optionalUrl,
    avatarDataUrl: z
      .string()
      .nullable()
      .refine((v) => isValidAvatarDataUrl(v), {
        message: "Avatar must be a PNG, JPEG, or WebP image under 2 MB.",
      })
      .optional(),
    timezone: z
      .string()
      .max(80)
      .refine(isValidIanaTimezone, "Invalid timezone")
      .optional(),
    dailyTaskGoal: z.number().int().min(1).max(50).optional(),
    defaultLanding: z
      .enum(["/dashboard", "/tasks", "/notes", "/calendar"])
      .optional(),
    joinedAt: z.string().max(64).optional(),
    updatedAt: z.string().max(64).optional(),
  })
  .strict();

export const settingsPatchSchema = z
  .object({
    weekStartsOn: z.enum(["sunday", "monday"]).optional(),
    timeFormat: z.enum(["12h", "24h"]).optional(),
    defaultTaskPriority: z.enum(["low", "medium", "high", "urgent"]).optional(),
    defaultTaskView: z.enum(["list", "kanban"]).optional(),
    dueReminderWindow: z.enum(["same_day", "1d", "3d"]).optional(),
    showOverdueDot: z.boolean().optional(),
    completionToasts: z.boolean().optional(),
    updatedAt: z.string().max(64).optional(),
  })
  .strict();

export const profileApiBodySchema = z
  .object({
    profile: profilePatchSchema.optional(),
    settings: settingsPatchSchema.optional(),
  })
  .strict();

const idStr = z.string().min(1).max(128);
const nullableId = idStr.nullable().optional().default(null);
const nullableDate = z.string().max(64).nullable().optional().default(null);
const prioritySchema = z.enum(["low", "medium", "high", "urgent"]).default("medium");
const taskStatusSchema = z
  .enum(["not_started", "in_progress", "pending", "completed"])
  .default("not_started");
const projectStatusSchema = z
  .enum([
    "not_started",
    "planning",
    "in_progress",
    "on_hold",
    "pending",
    "testing",
    "ready_to_deploy",
    "deployed",
    "completed",
  ])
  .default("planning");
const studyStatusSchema = z
  .enum(["not_started", "learning", "practicing", "revision_pending", "completed"])
  .default("not_started");
const noteColorSchema = z
  .enum(["default", "mint", "sky", "amber", "rose", "lavender", "slate"])
  .default("default");
const calendarCategorySchema = z
  .enum(["task", "deadline", "exam", "study", "personal", "milestone"])
  .default("personal");

const folderSchema = z.object({
  id: idStr,
  parent_id: nullableId,
  name: z.string().max(200),
  icon: z.string().max(64).default("folder"),
  color: z.string().max(32).default("#0f766e"),
  sort_order: z.number().int().min(0).max(1_000_000).default(0),
  deleted_at: nullableDate,
  created_at: z.string().max(64),
  updated_at: z.string().max(64),
});

const subtaskSchema = z.object({
  id: idStr,
  title: z.string().max(500),
  is_completed: z.boolean().default(false),
});

const taskSchema = z.object({
  id: idStr,
  folder_id: nullableId,
  project_id: nullableId,
  title: z.string().max(500),
  description: z.string().max(10_000).default(""),
  notes: z.string().max(20_000).default(""),
  category: z.string().max(100).default(""),
  due_date: nullableDate,
  priority: prioritySchema,
  status: taskStatusSchema,
  subtasks: z.array(subtaskSchema).max(200).default([]),
  sort_order: z.number().int().min(0).max(1_000_000).default(0),
  completed_at: nullableDate,
  deleted_at: nullableDate,
  created_at: z.string().max(64),
  updated_at: z.string().max(64),
});

const inboxSchema = z.object({
  id: idStr,
  folder_id: nullableId,
  title: z.string().max(500),
  description: z.string().max(10_000).default(""),
  priority: prioritySchema,
  due_date: nullableDate,
  status: z.enum(["open", "processed", "archived"]).default("open"),
  converted_type: z
    .enum(["task", "project", "study_topic", "note"])
    .nullable()
    .optional()
    .default(null),
  converted_id: nullableId,
  deleted_at: nullableDate,
  created_at: z.string().max(64),
  updated_at: z.string().max(64),
});

const noteChecklistSchema = z.object({
  id: idStr,
  text: z.string().max(1000),
  checked: z.boolean().default(false),
});

const noteSchema = z.object({
  id: idStr,
  folder_id: nullableId,
  project_id: nullableId,
  title: z.string().max(500).default(""),
  content: z.string().max(200_000).default(""),
  checklist: z.array(noteChecklistSchema).max(500).default([]),
  color: noteColorSchema,
  labels: z.array(z.string().max(64)).max(50).default([]),
  is_pinned: z.boolean().default(false),
  is_archived: z.boolean().default(false),
  version: z.number().int().min(1).max(1_000_000).default(1),
  deleted_at: nullableDate,
  created_at: z.string().max(64),
  updated_at: z.string().max(64),
});

const milestoneSchema = z.object({
  id: idStr,
  title: z.string().max(500),
  due_date: nullableDate,
  is_completed: z.boolean().default(false),
});

const featureSchema = z.object({
  id: idStr,
  title: z.string().max(500),
  description: z.string().max(5000).default(""),
  bucket: z.enum(["completed", "remaining", "future"]).default("remaining"),
  priority: prioritySchema,
});

const issueSchema = z.object({
  id: idStr,
  title: z.string().max(500),
  description: z.string().max(5000).default(""),
  severity: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  status: z.enum(["open", "in_progress", "resolved", "closed"]).default("open"),
});

const activitySchema = z.object({
  id: idStr,
  message: z.string().max(1000),
  created_at: z.string().max(64),
});

const projectSchema = z.object({
  id: idStr,
  folder_id: nullableId,
  name: z.string().max(300),
  description: z.string().max(10_000).default(""),
  goals: z.string().max(10_000).default(""),
  icon: z.string().max(64).default("rocket"),
  tech_stack: z.array(z.string().max(64)).max(100).default([]),
  start_date: nullableDate,
  deadline: nullableDate,
  status: projectStatusSchema,
  progress_mode: z.enum(["auto", "manual"]).default("auto"),
  manual_progress: z.number().min(0).max(100).default(0),
  github_url: urlOrEmpty,
  live_url: urlOrEmpty,
  docs_url: urlOrEmpty,
  notes: z.string().max(100_000).default(""),
  milestones: z.array(milestoneSchema).max(500).default([]),
  features: z.array(featureSchema).max(1000).default([]),
  issues: z.array(issueSchema).max(1000).default([]),
  activity: z.array(activitySchema).max(200).default([]),
  deleted_at: nullableDate,
  created_at: z.string().max(64),
  updated_at: z.string().max(64),
});

const subjectSchema = z.object({
  id: idStr,
  folder_id: nullableId,
  name: z.string().max(300),
  description: z.string().max(5000).default(""),
  color: z.string().max(32).default("#0f766e"),
  exam_date: nullableDate,
  deleted_at: nullableDate,
  created_at: z.string().max(64),
  updated_at: z.string().max(64),
});

const chapterSchema = z.object({
  id: idStr,
  subject_id: idStr,
  title: z.string().max(300),
  description: z.string().max(5000).default(""),
  deleted_at: nullableDate,
  created_at: z.string().max(64),
  updated_at: z.string().max(64),
});

const studyTopicSchema = z.object({
  id: idStr,
  chapter_id: idStr,
  parent_topic_id: nullableId,
  title: z.string().max(500),
  description: z.string().max(5000).default(""),
  notes: z.string().max(50_000).default(""),
  important_questions: z.array(z.string().max(2000)).max(200).default([]),
  reference_links: z
    .array(
      z.string().max(1000).refine(isValidHttpUrlOrEmpty, "Invalid reference URL")
    )
    .max(100)
    .default([]),
  status: studyStatusSchema,
  priority: prioritySchema,
  revision_date: nullableDate,
  practice_progress: z.number().min(0).max(100).default(0),
  remarks: z.string().max(5000).default(""),
  deleted_at: nullableDate,
  created_at: z.string().max(64),
  updated_at: z.string().max(64),
});

const studySessionSchema = z.object({
  id: idStr,
  subject_id: nullableId,
  duration_minutes: z.number().int().min(1).max(1440),
  notes: z.string().max(2000).default(""),
  created_at: z.string().max(64),
});

const calendarEventSchema = z.object({
  id: idStr,
  title: z.string().max(500),
  description: z.string().max(5000).default(""),
  event_date: z.string().max(32),
  start_time: z.string().max(16).default(""),
  end_time: z.string().max(16).default(""),
  category: calendarCategorySchema,
  priority: prioritySchema,
  folder_id: nullableId,
  project_id: nullableId,
  task_id: nullableId,
  deleted_at: nullableDate,
  created_at: z.string().max(64),
  updated_at: z.string().max(64),
});

const goalSchema = z.object({
  id: idStr,
  title: z.string().max(300),
  scope: z.enum(["daily", "weekly"]).default("daily"),
  target_value: z.number().int().min(1).max(100_000).default(1),
  current_value: z.number().int().min(0).max(1_000_000).default(0),
  unit: z.string().max(40).default("tasks"),
  period_start: z.string().max(32),
  period_end: z.string().max(32),
  is_completed: z.boolean().default(false),
  created_at: z.string().max(64),
  updated_at: z.string().max(64),
});

const habitSchema = z.object({
  id: idStr,
  title: z.string().max(300),
  description: z.string().max(2000).default(""),
  color: z.string().max(32).default("#0f766e"),
  target_per_week: z.number().int().min(1).max(7).default(7),
  is_archived: z.boolean().default(false),
  created_at: z.string().max(64),
  updated_at: z.string().max(64),
});

const habitLogSchema = z.object({
  id: idStr,
  habit_id: idStr,
  log_date: z.string().max(32),
  completed: z.boolean().default(true),
});

const hackathonSchema = z.object({
  id: idStr,
  name: z.string().max(300),
  organizer: z.string().max(200).default(""),
  platform_url: urlOrEmpty,
  mode: z.enum(["online", "in_person", "hybrid"]).default("online"),
  location: z.string().max(200).default(""),
  status: z
    .enum([
      "interested",
      "registered",
      "shortlisted",
      "in_progress",
      "submitted",
      "won",
      "completed",
      "missed",
    ])
    .default("interested"),
  registration_deadline: nullableDate,
  start_date: nullableDate,
  end_date: nullableDate,
  team_name: z.string().max(150).default(""),
  team_size: z.number().int().min(1).max(20).default(1),
  prize_pool: z.string().max(100).default(""),
  theme: z.string().max(150).default(""),
  idea: z.string().max(10_000).default(""),
  notes: z.string().max(50_000).default(""),
  project_id: nullableId,
  deleted_at: nullableDate,
  created_at: z.string().max(64),
  updated_at: z.string().max(64),
});

export const workspaceApiBodySchema = z
  .object({
    folders: z.array(folderSchema).max(2000).default([]),
    tasks: z.array(taskSchema).max(10000).default([]),
    inbox: z.array(inboxSchema).max(5000).default([]),
    notes: z.array(noteSchema).max(5000).default([]),
    projects: z.array(projectSchema).max(1000).default([]),
    subjects: z.array(subjectSchema).max(500).default([]),
    chapters: z.array(chapterSchema).max(3000).default([]),
    study_topics: z.array(studyTopicSchema).max(10000).default([]),
    study_sessions: z.array(studySessionSchema).max(10000).default([]),
    calendar_events: z.array(calendarEventSchema).max(10000).default([]),
    goals: z.array(goalSchema).max(1000).default([]),
    habits: z.array(habitSchema).max(500).default([]),
    habit_logs: z.array(habitLogSchema).max(50000).default([]),
    hackathons: z.array(hackathonSchema).max(1000).default([]),
  })
  .strict();
