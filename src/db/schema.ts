import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type {
  NoteChecklistItem,
  ProjectActivity,
  ProjectFeature,
  ProjectIssue,
  ProjectMilestone,
  SubtaskItem,
} from "@/lib/storage/types";

// ============================================================================
// Better Auth Core Tables (+ DPDP 18+ consent metadata on user)
// ============================================================================

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  ageConfirmed: boolean("age_confirmed").notNull().default(false),
  consentAt: timestamp("consent_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_user_id_idx").on(table.userId)]
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("account_user_id_idx").on(table.userId)]
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)]
);

// ============================================================================
// DAYFLOW Profile & App Preferences (1:1 per user)
// ============================================================================

export const profiles = pgTable("profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  displayName: text("display_name").notNull().default("Personal User"),
  username: text("username").notNull().default(""),
  email: text("email").notNull().default(""),
  role: text("role").notNull().default("Developer"),
  bio: text("bio").notNull().default(""),
  location: text("location").notNull().default(""),
  website: text("website").notNull().default(""),
  github: text("github").notNull().default(""),
  linkedin: text("linkedin").notNull().default(""),
  avatarDataUrl: text("avatar_data_url"),
  timezone: text("timezone").notNull().default("UTC"),
  dailyTaskGoal: integer("daily_task_goal").notNull().default(4),
  defaultLanding: text("default_landing").notNull().default("/dashboard"),
  joinedAt: text("joined_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const userSettings = pgTable("user_settings", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  weekStartsOn: text("week_starts_on").notNull().default("sunday"),
  timeFormat: text("time_format").notNull().default("12h"),
  defaultTaskPriority: text("default_task_priority").notNull().default("medium"),
  defaultTaskView: text("default_task_view").notNull().default("list"),
  dueReminderWindow: text("due_reminder_window").notNull().default("1d"),
  showOverdueDot: boolean("show_overdue_dot").notNull().default(true),
  completionToasts: boolean("completion_toasts").notNull().default(true),
  updatedAt: text("updated_at").notNull(),
});

// ============================================================================
// DAYFLOW Workspace Relational Tables (all isolated by user_id)
// ============================================================================

export const folders = pgTable(
  "folders",
  {
    id: text("id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    parentId: text("parent_id"),
    name: text("name").notNull(),
    icon: text("icon").notNull().default("folder"),
    color: text("color").notNull().default("#0f766e"),
    sortOrder: integer("sort_order").notNull().default(0),
    deletedAt: text("deleted_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index("folders_user_id_idx").on(table.userId),
  ]
);

export const projects = pgTable(
  "projects",
  {
    id: text("id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    folderId: text("folder_id"),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    goals: text("goals").notNull().default(""),
    icon: text("icon").notNull().default("rocket"),
    techStack: jsonb("tech_stack").$type<string[]>().notNull().default([]),
    startDate: text("start_date"),
    deadline: text("deadline"),
    status: text("status").notNull().default("planning"),
    progressMode: text("progress_mode").notNull().default("auto"),
    manualProgress: integer("manual_progress").notNull().default(0),
    githubUrl: text("github_url").notNull().default(""),
    liveUrl: text("live_url").notNull().default(""),
    docsUrl: text("docs_url").notNull().default(""),
    notes: text("notes").notNull().default(""),
    milestones: jsonb("milestones").$type<ProjectMilestone[]>().notNull().default([]),
    features: jsonb("features").$type<ProjectFeature[]>().notNull().default([]),
    issues: jsonb("issues").$type<ProjectIssue[]>().notNull().default([]),
    activity: jsonb("activity").$type<ProjectActivity[]>().notNull().default([]),
    deletedAt: text("deleted_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index("projects_user_id_idx").on(table.userId),
  ]
);

export const tasks = pgTable(
  "tasks",
  {
    id: text("id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    folderId: text("folder_id"),
    projectId: text("project_id"),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    notes: text("notes").notNull().default(""),
    category: text("category").notNull().default(""),
    dueDate: text("due_date"),
    priority: text("priority").notNull().default("medium"),
    status: text("status").notNull().default("not_started"),
    subtasks: jsonb("subtasks").$type<SubtaskItem[]>().notNull().default([]),
    sortOrder: integer("sort_order").notNull().default(0),
    completedAt: text("completed_at"),
    deletedAt: text("deleted_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index("tasks_user_id_idx").on(table.userId),
    index("tasks_user_status_idx").on(table.userId, table.status),
  ]
);

export const inboxItems = pgTable(
  "inbox_items",
  {
    id: text("id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    folderId: text("folder_id"),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    priority: text("priority").notNull().default("medium"),
    dueDate: text("due_date"),
    status: text("status").notNull().default("open"),
    convertedType: text("converted_type"),
    convertedId: text("converted_id"),
    deletedAt: text("deleted_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index("inbox_items_user_id_idx").on(table.userId),
  ]
);

export const notes = pgTable(
  "notes",
  {
    id: text("id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    folderId: text("folder_id"),
    projectId: text("project_id"),
    title: text("title").notNull().default(""),
    content: text("content").notNull().default(""),
    checklist: jsonb("checklist").$type<NoteChecklistItem[]>().notNull().default([]),
    color: text("color").notNull().default("default"),
    labels: jsonb("labels").$type<string[]>().notNull().default([]),
    isPinned: boolean("is_pinned").notNull().default(false),
    isArchived: boolean("is_archived").notNull().default(false),
    version: integer("version").notNull().default(1),
    deletedAt: text("deleted_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index("notes_user_id_idx").on(table.userId),
  ]
);

export const subjects = pgTable(
  "subjects",
  {
    id: text("id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    folderId: text("folder_id"),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    color: text("color").notNull().default("#0f766e"),
    examDate: text("exam_date"),
    deletedAt: text("deleted_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index("subjects_user_id_idx").on(table.userId),
  ]
);

export const chapters = pgTable(
  "chapters",
  {
    id: text("id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    subjectId: text("subject_id").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    deletedAt: text("deleted_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index("chapters_user_id_idx").on(table.userId),
  ]
);

export const studyTopics = pgTable(
  "study_topics",
  {
    id: text("id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    chapterId: text("chapter_id").notNull(),
    parentTopicId: text("parent_topic_id"),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    notes: text("notes").notNull().default(""),
    importantQuestions: jsonb("important_questions")
      .$type<string[]>()
      .notNull()
      .default([]),
    referenceLinks: jsonb("reference_links")
      .$type<string[]>()
      .notNull()
      .default([]),
    status: text("status").notNull().default("not_started"),
    priority: text("priority").notNull().default("medium"),
    revisionDate: text("revision_date"),
    practiceProgress: integer("practice_progress").notNull().default(0),
    remarks: text("remarks").notNull().default(""),
    deletedAt: text("deleted_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index("study_topics_user_id_idx").on(table.userId),
  ]
);

export const studySessions = pgTable(
  "study_sessions",
  {
    id: text("id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    subjectId: text("subject_id"),
    durationMinutes: integer("duration_minutes").notNull(),
    notes: text("notes").notNull().default(""),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index("study_sessions_user_id_idx").on(table.userId),
  ]
);

export const calendarEvents = pgTable(
  "calendar_events",
  {
    id: text("id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    eventDate: text("event_date").notNull(),
    startTime: text("start_time").notNull().default(""),
    endTime: text("end_time").notNull().default(""),
    category: text("category").notNull().default("personal"),
    priority: text("priority").notNull().default("medium"),
    folderId: text("folder_id"),
    projectId: text("project_id"),
    taskId: text("task_id"),
    deletedAt: text("deleted_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index("calendar_events_user_id_idx").on(table.userId),
  ]
);

export const goals = pgTable(
  "goals",
  {
    id: text("id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    scope: text("scope").notNull().default("daily"),
    targetValue: integer("target_value").notNull().default(1),
    currentValue: integer("current_value").notNull().default(0),
    unit: text("unit").notNull().default("tasks"),
    periodStart: text("period_start").notNull(),
    periodEnd: text("period_end").notNull(),
    isCompleted: boolean("is_completed").notNull().default(false),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index("goals_user_id_idx").on(table.userId),
  ]
);

export const habits = pgTable(
  "habits",
  {
    id: text("id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    color: text("color").notNull().default("#0f766e"),
    targetPerWeek: integer("target_per_week").notNull().default(7),
    isArchived: boolean("is_archived").notNull().default(false),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index("habits_user_id_idx").on(table.userId),
  ]
);

export const habitLogs = pgTable(
  "habit_logs",
  {
    id: text("id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    habitId: text("habit_id").notNull(),
    logDate: text("log_date").notNull(),
    completed: boolean("completed").notNull().default(true),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index("habit_logs_user_id_idx").on(table.userId),
    uniqueIndex("habit_logs_user_habit_date_idx").on(
      table.userId,
      table.habitId,
      table.logDate
    ),
  ]
);

export const hackathons = pgTable(
  "hackathons",
  {
    id: text("id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    organizer: text("organizer").notNull().default(""),
    platformUrl: text("platform_url").notNull().default(""),
    mode: text("mode").notNull().default("online"),
    location: text("location").notNull().default(""),
    status: text("status").notNull().default("interested"),
    registrationDeadline: text("registration_deadline"),
    startDate: text("start_date"),
    endDate: text("end_date"),
    teamName: text("team_name").notNull().default(""),
    teamSize: integer("team_size").notNull().default(1),
    prizePool: text("prize_pool").notNull().default(""),
    theme: text("theme").notNull().default(""),
    idea: text("idea").notNull().default(""),
    notes: text("notes").notNull().default(""),
    projectId: text("project_id"),
    deletedAt: text("deleted_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index("hackathons_user_id_idx").on(table.userId),
  ]
);
