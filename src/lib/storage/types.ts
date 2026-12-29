import type { Priority, ProjectStatus, TaskStatus } from "@/types/dayflow";

export type InboxStatus = "open" | "processed" | "archived";
export type ConvertibleType = "task" | "project" | "study_topic" | "note";
export type NoteColor =
  | "default"
  | "mint"
  | "sky"
  | "amber"
  | "rose"
  | "lavender"
  | "slate";

export type FeatureBucket = "completed" | "remaining" | "future";
export type IssueSeverity = "low" | "medium" | "high" | "critical";
export type IssueStatus = "open" | "in_progress" | "resolved" | "closed";
export type StudyStatus =
  | "not_started"
  | "learning"
  | "practicing"
  | "revision_pending"
  | "completed";
export type CalendarCategory =
  | "task"
  | "deadline"
  | "exam"
  | "study"
  | "personal"
  | "milestone";

export type HackathonMode = "online" | "in_person" | "hybrid";
export type HackathonStatus =
  | "interested"
  | "registered"
  | "shortlisted"
  | "in_progress"
  | "submitted"
  | "won"
  | "completed"
  | "missed";

export interface FolderRecord {
  id: string;
  parent_id: string | null;
  name: string;
  icon: string;
  color: string;
  sort_order: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SubtaskItem {
  id: string;
  title: string;
  is_completed: boolean;
}

export interface TaskRecord {
  id: string;
  folder_id: string | null;
  project_id: string | null;
  title: string;
  description: string;
  notes: string;
  category: string;
  due_date: string | null;
  priority: Priority;
  status: TaskStatus;
  subtasks: SubtaskItem[];
  sort_order: number;
  completed_at: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface InboxRecord {
  id: string;
  folder_id: string | null;
  title: string;
  description: string;
  priority: Priority;
  due_date: string | null;
  status: InboxStatus;
  converted_type: ConvertibleType | null;
  converted_id: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface NoteChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface NoteRecord {
  id: string;
  folder_id: string | null;
  project_id: string | null;
  title: string;
  content: string;
  checklist: NoteChecklistItem[];
  color: NoteColor;
  labels: string[];
  is_pinned: boolean;
  is_archived: boolean;
  version: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

// Phase 3: Projects
export interface ProjectMilestone {
  id: string;
  title: string;
  due_date: string | null;
  is_completed: boolean;
}

export interface ProjectFeature {
  id: string;
  title: string;
  description: string;
  bucket: FeatureBucket;
  priority: Priority;
}

export interface ProjectIssue {
  id: string;
  title: string;
  description: string;
  severity: IssueSeverity;
  status: IssueStatus;
}

export interface ProjectActivity {
  id: string;
  message: string;
  created_at: string;
}

export interface ProjectRecord {
  id: string;
  folder_id: string | null;
  name: string;
  description: string;
  goals: string;
  icon: string;
  tech_stack: string[];
  start_date: string | null;
  deadline: string | null;
  status: ProjectStatus;
  progress_mode: "auto" | "manual";
  manual_progress: number;
  github_url: string;
  live_url: string;
  docs_url: string;
  notes: string;
  milestones: ProjectMilestone[];
  features: ProjectFeature[];
  issues: ProjectIssue[];
  activity: ProjectActivity[];
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

// Phase 3: Studies
export interface StudyTopicRecord {
  id: string;
  chapter_id: string;
  parent_topic_id: string | null;
  title: string;
  description: string;
  notes: string;
  important_questions: string[];
  reference_links: string[];
  status: StudyStatus;
  priority: Priority;
  revision_date: string | null;
  practice_progress: number;
  remarks: string;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChapterRecord {
  id: string;
  subject_id: string;
  title: string;
  description: string;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SubjectRecord {
  id: string;
  folder_id: string | null;
  name: string;
  description: string;
  color: string;
  exam_date: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface StudySessionRecord {
  id: string;
  subject_id: string | null;
  duration_minutes: number;
  notes: string;
  created_at: string;
}

// Phase 3: Calendar
export interface CalendarEventRecord {
  id: string;
  title: string;
  description: string;
  event_date: string;
  start_time: string;
  end_time: string;
  category: CalendarCategory;
  priority: Priority;
  folder_id: string | null;
  project_id: string | null;
  task_id: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

// Phase 4: Goals & Habits
export type GoalScope = "daily" | "weekly";

export interface GoalRecord {
  id: string;
  title: string;
  scope: GoalScope;
  target_value: number;
  current_value: number;
  unit: string;
  period_start: string;
  period_end: string;
  is_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface HabitRecord {
  id: string;
  title: string;
  description: string;
  color: string;
  target_per_week: number;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface HabitLogRecord {
  id: string;
  habit_id: string;
  log_date: string; // YYYY-MM-DD
  completed: boolean;
}

export interface HackathonRecord {
  id: string;
  name: string;
  organizer: string;
  platform_url: string;
  mode: HackathonMode;
  location: string;
  status: HackathonStatus;
  registration_deadline: string | null;
  start_date: string | null;
  end_date: string | null;
  team_name: string;
  team_size: number;
  prize_pool: string;
  theme: string;
  idea: string;
  notes: string;
  project_id: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface LocalDatabase {
  folders: FolderRecord[];
  tasks: TaskRecord[];
  inbox: InboxRecord[];
  notes: NoteRecord[];
  projects: ProjectRecord[];
  subjects: SubjectRecord[];
  chapters: ChapterRecord[];
  study_topics: StudyTopicRecord[];
  study_sessions: StudySessionRecord[];
  calendar_events: CalendarEventRecord[];
  goals: GoalRecord[];
  habits: HabitRecord[];
  habit_logs: HabitLogRecord[];
  hackathons: HackathonRecord[];
}

export const NOTE_COLOR_CLASSES: Record<NoteColor, string> = {
  default: "bg-surface border-border",
  mint: "bg-teal-50/50 border-teal-200/70 dark:bg-teal-950/20 dark:border-teal-900/50",
  sky: "bg-zinc-100/70 border-zinc-200 dark:bg-zinc-900/70 dark:border-zinc-800",
  amber: "bg-amber-50/50 border-amber-200/70 dark:bg-amber-950/20 dark:border-amber-900/50",
  rose: "bg-red-50/50 border-red-200/70 dark:bg-red-950/20 dark:border-red-900/50",
  lavender: "bg-stone-100/70 border-stone-200 dark:bg-stone-900/70 dark:border-stone-800",
  slate: "bg-neutral-100/80 border-neutral-200 dark:bg-neutral-900/80 dark:border-neutral-800",
};

export const FOLDER_COLORS = [
  "#18181b",
  "#52525b",
  "#0f766e",
  "#a16207",
  "#b91c1c",
  "#44403c",
  "#3f3f46",
  "#71717a",
] as const;

export const FOLDER_ICON_OPTIONS = [
  "folder",
  "rocket",
  "book-open",
  "lightbulb",
  "briefcase",
  "user",
  "code",
  "star",
] as const;

export const PROJECT_STATUSES: Array<{ id: ProjectStatus; label: string }> = [
  { id: "not_started", label: "Not Started" },
  { id: "planning", label: "Planning" },
  { id: "in_progress", label: "In Progress" },
  { id: "on_hold", label: "On Hold" },
  { id: "pending", label: "Pending" },
  { id: "testing", label: "Testing" },
  { id: "ready_to_deploy", label: "Ready to Deploy" },
  { id: "deployed", label: "Deployed" },
  { id: "completed", label: "Completed" },
];

export const STUDY_STATUSES: Array<{ id: StudyStatus; label: string }> = [
  { id: "not_started", label: "Not Started" },
  { id: "learning", label: "Learning" },
  { id: "practicing", label: "Practicing" },
  { id: "revision_pending", label: "Revision Pending" },
  { id: "completed", label: "Completed" },
];

export const CALENDAR_CATEGORY_META: Record<
  CalendarCategory,
  { label: string; dot: string }
> = {
  task: { label: "Task", dot: "bg-teal-600 dark:bg-teal-400" },
  deadline: { label: "Deadline", dot: "bg-red-600 dark:bg-red-400" },
  exam: { label: "Exam", dot: "bg-amber-600 dark:bg-amber-400" },
  study: { label: "Study", dot: "bg-zinc-600 dark:bg-zinc-400" },
  personal: { label: "Personal", dot: "bg-stone-500 dark:bg-stone-400" },
  milestone: { label: "Milestone", dot: "bg-foreground" },
};

export const HACKATHON_STATUSES: Array<{ id: HackathonStatus; label: string }> = [
  { id: "interested", label: "Interested" },
  { id: "registered", label: "Registered" },
  { id: "shortlisted", label: "Shortlisted" },
  { id: "in_progress", label: "In Progress" },
  { id: "submitted", label: "Submitted" },
  { id: "won", label: "Won" },
  { id: "completed", label: "Completed" },
  { id: "missed", label: "Missed" },
];

export const HACKATHON_MODES: Array<{ id: HackathonMode; label: string }> = [
  { id: "online", label: "Online" },
  { id: "in_person", label: "In-Person" },
  { id: "hybrid", label: "Hybrid" },
];
