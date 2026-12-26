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

const optionalUrl = z
  .string()
  .max(500)
  .refine(
    (v) => v === "" || /^https?:\/\//i.test(v),
    "URL must start with http:// or https://"
  )
  .optional();

export const profilePatchSchema = z
  .object({
    displayName: z.string().trim().min(1).max(80).optional(),
    username: z.string().trim().max(40).optional(),
    email: z.string().trim().max(160).optional(),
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
    timezone: z.string().max(80).optional(),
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

const recordWithId = z.object({ id: z.string().min(1).max(128) }).passthrough();

export const workspaceApiBodySchema = z
  .object({
    folders: z.array(recordWithId).max(2000).default([]),
    tasks: z.array(recordWithId).max(10000).default([]),
    inbox: z.array(recordWithId).max(5000).default([]),
    notes: z.array(recordWithId).max(5000).default([]),
    projects: z.array(recordWithId).max(1000).default([]),
    subjects: z.array(recordWithId).max(500).default([]),
    chapters: z.array(recordWithId).max(3000).default([]),
    study_topics: z.array(recordWithId).max(10000).default([]),
    study_sessions: z.array(recordWithId).max(10000).default([]),
    calendar_events: z.array(recordWithId).max(10000).default([]),
    goals: z.array(recordWithId).max(1000).default([]),
    habits: z.array(recordWithId).max(500).default([]),
    habit_logs: z.array(recordWithId).max(50000).default([]),
  })
  .strict();
