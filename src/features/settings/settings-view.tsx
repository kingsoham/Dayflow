"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowRight,
  Bell,
  Calendar,
  Cloud,
  HardDrive,
  Minus,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import {
  getInitials,
  saveProfile,
  useUserProfile,
  type UserProfile,
} from "@/lib/storage/profile-store";
import {
  saveAppSettings,
  useAppSettings,
  type DefaultTaskView,
  type ReminderWindow,
  type TimeFormat,
  type WeekStart,
} from "@/lib/storage/settings-store";
import { useSession } from "@/lib/auth-client";
import { useLocalDb } from "@/lib/storage/use-local-db";
import {
  MAX_USER_STORAGE_BYTES,
  calculateQuotaUsage,
  calculateUtf8Bytes,
  formatBytes,
  type QuotaUsage,
} from "@/lib/storage/quota";
import type { Priority } from "@/types/dayflow";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const COMMON_TIMEZONES = [
  "UTC",
  "Asia/Kolkata",
  "Asia/Tokyo",
  "Asia/Singapore",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Australia/Sydney",
];

function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2.5 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-foreground">{label}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors cursor-pointer",
        checked
          ? "border-accent bg-accent"
          : "border-border-strong bg-surface-muted"
      )}
    >
      <span
        className={cn(
          "inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform dark:bg-[#0e0e0f]",
          checked ? "translate-x-5" : "translate-x-0.5"
        )}
      />
    </button>
  );
}

export function SettingsView() {
  const profile = useUserProfile();
  const settings = useAppSettings();
  const localDb = useLocalDb();
  const { data: session } = useSession();
  const cloudConfigured = Boolean(session?.user?.id);
  const [cloudQuota, setCloudQuota] = useState<QuotaUsage | null>(null);

  useEffect(() => {
    if (!cloudConfigured) return;
    let active = true;
    const timer = setTimeout(() => {
      fetch("/api/storage-usage", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((json: QuotaUsage | null) => {
          if (active && json && typeof json.usedBytes === "number") {
            setCloudQuota(json);
          }
        })
        .catch(() => {
          // Fallback to local estimate if offline.
        });
    }, 600);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [cloudConfigured, localDb]);

  const localQuota = calculateQuotaUsage(
    calculateUtf8Bytes(localDb) +
      calculateUtf8Bytes(profile) +
      calculateUtf8Bytes(settings),
    MAX_USER_STORAGE_BYTES
  );
  const quota = cloudConfigured && cloudQuota ? cloudQuota : localQuota;

  const timezoneOptions = COMMON_TIMEZONES.includes(profile.timezone)
    ? COMMON_TIMEZONES
    : [profile.timezone, ...COMMON_TIMEZONES];

  function updateProfileField<K extends keyof UserProfile>(
    key: K,
    value: UserProfile[K],
    label: string
  ) {
    saveProfile({ [key]: value });
    if (settings.completionToasts) {
      toast.success(label);
    }
  }

  function updateSetting<K extends keyof typeof settings>(
    key: K,
    value: (typeof settings)[K],
    label?: string
  ) {
    saveAppSettings({ [key]: value });
    if (label && settings.completionToasts) {
      toast.success(label);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <p className="text-[13px] text-muted-foreground">
        Configure workspace defaults, planning rules, and reminder preferences. Changes save automatically.
      </p>

      {/* Account Summary */}
      <section className="overflow-hidden rounded-lg border border-border bg-surface">
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            {profile.avatarDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatarDataUrl}
                alt={profile.displayName}
                className="h-11 w-11 shrink-0 rounded-full object-cover ring-1 ring-border"
              />
            ) : (
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                {getInitials(profile.displayName)}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {profile.displayName}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {profile.email || `${profile.role} · Local workspace`}
              </p>
            </div>
          </div>

          <Link href="/profile">
            <Button variant="outline" size="sm">
              Manage Profile
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>

        <div className="space-y-2.5 border-t border-border bg-surface-muted/25 px-5 py-3.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-muted-foreground">
              {cloudConfigured ? (
                <Cloud className="h-3.5 w-3.5 text-accent" />
              ) : (
                <HardDrive className="h-3.5 w-3.5" />
              )}
              {cloudConfigured ? "Synced with Neon PostgreSQL" : "Local browser storage"}
            </span>
            <Badge variant={cloudConfigured ? "accent" : "default"}>
              {cloudConfigured ? "Neon Connected" : "Offline-ready"}
            </Badge>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">Storage used</span>
              <span className="font-medium tabular-nums text-foreground">
                {formatBytes(quota.usedBytes)} / {formatBytes(quota.limitBytes)}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className={cn(
                  "h-full rounded-full transition-[width] duration-300",
                  quota.isOverLimit
                    ? "bg-danger"
                    : quota.isNearLimit
                      ? "bg-warning"
                      : "bg-accent"
                )}
                style={{
                  width: `${quota.usedBytes > 0 ? Math.max(1.5, quota.percent) : 0}%`,
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Workspace Defaults */}
      <section className="overflow-hidden rounded-lg border border-border bg-surface">
        <div className="flex items-center gap-2 border-b border-border px-5 py-3.5">
          <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
          <h2 className="text-xs font-semibold text-foreground">
            Workspace Preferences
          </h2>
        </div>

        <div className="divide-y divide-border">
          <SettingRow
            label="Default landing page"
            description="Choose which section opens first when starting DAYFLOW."
          >
            <select
              value={profile.defaultLanding}
              onChange={(e) =>
                updateProfileField(
                  "defaultLanding",
                  e.target.value as UserProfile["defaultLanding"],
                  "Default landing page updated"
                )
              }
              aria-label="Default landing page"
              className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
            >
              <option value="/dashboard">Dashboard</option>
              <option value="/tasks">My Tasks</option>
              <option value="/calendar">Calendar</option>
              <option value="/notes">Notes</option>
            </select>
          </SettingRow>

          <SettingRow
            label="Daily task target"
            description="Number of tasks you aim to finish each day."
          >
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={profile.dailyTaskGoal <= 1}
                onClick={() =>
                  updateProfileField(
                    "dailyTaskGoal",
                    Math.max(1, profile.dailyTaskGoal - 1),
                    "Daily target updated"
                  )
                }
                aria-label="Decrease daily target"
              >
                <Minus className="h-3.5 w-3.5" />
              </Button>
              <span className="w-10 text-center text-xs font-semibold tabular-nums text-foreground">
                {profile.dailyTaskGoal}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={profile.dailyTaskGoal >= 50}
                onClick={() =>
                  updateProfileField(
                    "dailyTaskGoal",
                    Math.min(50, profile.dailyTaskGoal + 1),
                    "Daily target updated"
                  )
                }
                aria-label="Increase daily target"
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>
          </SettingRow>

          <SettingRow
            label="Time zone"
            description="Used for greetings, deadlines, and daily boundaries."
          >
            <select
              value={profile.timezone}
              onChange={(e) =>
                updateProfileField(
                  "timezone",
                  e.target.value,
                  "Time zone updated"
                )
              }
              aria-label="Time zone"
              className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
            >
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </SettingRow>
        </div>
      </section>

      {/* Planning & Task Defaults */}
      <section className="overflow-hidden rounded-lg border border-border bg-surface">
        <div className="flex items-center gap-2 border-b border-border px-5 py-3.5">
          <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
          <h2 className="text-xs font-semibold text-foreground">
            Planning &amp; Task Defaults
          </h2>
        </div>

        <div className="divide-y divide-border">
          <SettingRow
            label="Week starts on"
            description="First day shown in calendars and weekly planning views."
          >
            <div className="flex rounded-md border border-border bg-surface p-0.5">
              {(["sunday", "monday"] as WeekStart[]).map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() =>
                    updateSetting("weekStartsOn", day, "Week start updated")
                  }
                  className={cn(
                    "rounded-[5px] px-2.5 py-1 text-xs font-medium capitalize transition-colors cursor-pointer",
                    settings.weekStartsOn === day
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {day}
                </button>
              ))}
            </div>
          </SettingRow>

          <SettingRow
            label="Time format"
            description="Display event times using 12-hour or 24-hour clocks."
          >
            <div className="flex rounded-md border border-border bg-surface p-0.5">
              {(
                [
                  { id: "12h", label: "12-hour" },
                  { id: "24h", label: "24-hour" },
                ] as Array<{ id: TimeFormat; label: string }>
              ).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() =>
                    updateSetting("timeFormat", fmt.id, "Time format updated")
                  }
                  className={cn(
                    "rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                    settings.timeFormat === fmt.id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          </SettingRow>

          <SettingRow
            label="Default task priority"
            description="Pre-selected priority when creating a new task."
          >
            <select
              value={settings.defaultTaskPriority}
              onChange={(e) =>
                updateSetting(
                  "defaultTaskPriority",
                  e.target.value as Priority,
                  "Default priority updated"
                )
              }
              aria-label="Default task priority"
              className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </SettingRow>

          <SettingRow
            label="Default task view"
            description="Open My Tasks in List view or Kanban Board view."
          >
            <div className="flex rounded-md border border-border bg-surface p-0.5">
              {(
                [
                  { id: "list", label: "List" },
                  { id: "kanban", label: "Board" },
                ] as Array<{ id: DefaultTaskView; label: string }>
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() =>
                    updateSetting(
                      "defaultTaskView",
                      mode.id,
                      "Default task view updated"
                    )
                  }
                  className={cn(
                    "rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                    settings.defaultTaskView === mode.id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </SettingRow>
        </div>
      </section>

      {/* Notifications & Reminders */}
      <section className="overflow-hidden rounded-lg border border-border bg-surface">
        <div className="flex items-center gap-2 border-b border-border px-5 py-3.5">
          <Bell className="h-3.5 w-3.5 text-muted-foreground" />
          <h2 className="text-xs font-semibold text-foreground">
            Notifications &amp; Reminders
          </h2>
        </div>

        <div className="divide-y divide-border">
          <SettingRow
            label="Overdue alert indicator"
            description="Show a badge dot on the bell icon when tasks are overdue or need revision."
          >
            <Toggle
              checked={settings.showOverdueDot}
              onChange={(next) =>
                updateSetting(
                  "showOverdueDot",
                  next,
                  next ? "Overdue badge enabled" : "Overdue badge hidden"
                )
              }
              label="Toggle overdue alert indicator"
            />
          </SettingRow>

          <SettingRow
            label="Due-soon reminder window"
            description="Highlight upcoming tasks and deadlines ahead of time."
          >
            <select
              value={settings.dueReminderWindow}
              onChange={(e) =>
                updateSetting(
                  "dueReminderWindow",
                  e.target.value as ReminderWindow,
                  "Reminder window updated"
                )
              }
              aria-label="Due-soon reminder window"
              className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
            >
              <option value="same_day">Same day</option>
              <option value="1d">1 day before</option>
              <option value="3d">3 days before</option>
            </select>
          </SettingRow>

          <SettingRow
            label="Action confirmation toasts"
            description="Show subtle feedback messages when saving preferences or completing actions."
          >
            <Toggle
              checked={settings.completionToasts}
              onChange={(next) => saveAppSettings({ completionToasts: next })}
              label="Toggle action confirmation toasts"
            />
          </SettingRow>
        </div>
      </section>
    </div>
  );
}
