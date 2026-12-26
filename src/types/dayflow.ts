export type TaskStatus = "not_started" | "in_progress" | "pending" | "completed";
export type Priority = "low" | "medium" | "high" | "urgent";
export type ProjectStatus =
  | "not_started"
  | "planning"
  | "in_progress"
  | "on_hold"
  | "pending"
  | "testing"
  | "ready_to_deploy"
  | "deployed"
  | "completed";

export type WidgetId =
  | "today_todos"
  | "upcoming_deadlines"
  | "quick_capture"
  | "recent_projects"
  | "study_progress"
  | "daily_goals"
  | "weekly_overview"
  | "upcoming_events"
  | "recent_notes"
  | "reminders";

export interface DashboardWidgetPreference {
  id: WidgetId;
  visible: boolean;
  order: number;
}

export interface DashboardSummary {
  tasks: {
    total: number;
    not_started: number;
    in_progress: number;
    pending: number;
    completed: number;
    overdue: number;
  };
  projects: {
    total: number;
    planning: number;
    in_progress: number;
    on_hold: number;
    ready_to_deploy: number;
    deployed: number;
    completed: number;
  };
  studies: {
    total_subjects: number;
    total_chapters: number;
    topics_completed: number;
    topics_pending: number;
    revision_pending: number;
  };
  inbox_open: number;
  today_todos: Array<{
    id: string;
    title: string;
    status: TaskStatus;
    priority: Priority;
    due_date: string | null;
  }>;
  upcoming_deadlines: Array<{
    id: string;
    title: string;
    type: "task" | "project";
    date: string;
    priority: Priority;
  }>;
  recent_projects: Array<{
    id: string;
    name: string;
    status: ProjectStatus;
    deadline: string | null;
    progress_mode: "auto" | "manual";
    manual_progress: number;
    icon: string;
  }>;
  recent_notes: Array<{
    id: string;
    title: string;
    content_text: string;
    is_pinned: boolean;
    updated_at: string;
  }>;
  upcoming_events: Array<{
    id: string;
    title: string;
    event_date: string;
    start_time: string | null;
    category: string;
  }>;
  daily_goals: Array<{
    id: string;
    title: string;
    target_value: number;
    current_value: number;
    unit: string;
    is_completed: boolean;
  }>;
}

export const DEFAULT_WIDGETS: DashboardWidgetPreference[] = [
  { id: "today_todos", visible: true, order: 0 },
  { id: "upcoming_deadlines", visible: true, order: 1 },
  { id: "quick_capture", visible: true, order: 2 },
  { id: "recent_projects", visible: true, order: 3 },
  { id: "study_progress", visible: true, order: 4 },
  { id: "daily_goals", visible: true, order: 5 },
  { id: "weekly_overview", visible: true, order: 6 },
  { id: "upcoming_events", visible: true, order: 7 },
  { id: "recent_notes", visible: true, order: 8 },
  { id: "reminders", visible: true, order: 9 },
];

export const WIDGET_LABELS: Record<WidgetId, string> = {
  today_todos: "Today's To-Do List",
  upcoming_deadlines: "Upcoming Deadlines",
  quick_capture: "Quick Capture",
  recent_projects: "Recent Projects",
  study_progress: "Current Study Progress",
  daily_goals: "Daily Goals",
  weekly_overview: "Weekly Productivity Overview",
  upcoming_events: "Upcoming Calendar Events",
  recent_notes: "Recently Created Notes",
  reminders: "Important Reminders",
};

export const EMPTY_DASHBOARD_SUMMARY: DashboardSummary = {
  tasks: {
    total: 0,
    not_started: 0,
    in_progress: 0,
    pending: 0,
    completed: 0,
    overdue: 0,
  },
  projects: {
    total: 0,
    planning: 0,
    in_progress: 0,
    on_hold: 0,
    ready_to_deploy: 0,
    deployed: 0,
    completed: 0,
  },
  studies: {
    total_subjects: 0,
    total_chapters: 0,
    topics_completed: 0,
    topics_pending: 0,
    revision_pending: 0,
  },
  inbox_open: 0,
  today_todos: [],
  upcoming_deadlines: [],
  recent_projects: [],
  recent_notes: [],
  upcoming_events: [],
  daily_goals: [],
};
