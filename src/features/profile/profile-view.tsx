"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import {
  Camera,
  Trash2,
  MapPin,
  Globe,
  Clock,
  CheckCircle2,
  FolderKanban,
  Flame,
  BookOpen,
  ShieldCheck,
  Download,
  LogOut,
  KeyRound,
  Sun,
  Moon,
  Monitor,
  ExternalLink,
  Save,
  RotateCcw,
  ArrowRight,
} from "lucide-react";
import {
  calculateHabitStreak,
  readDb,
} from "@/lib/storage/local-store";
import { useLocalDb } from "@/lib/storage/use-local-db";
import {
  getInitials,
  saveProfile,
  useUserProfile,
  type UserProfile,
  type UserRole,
} from "@/lib/storage/profile-store";
import { clearAllUserLocalCaches } from "@/components/cloud-sync-provider";
import { readAppSettings } from "@/lib/storage/settings-store";
import { signOut, useSession } from "@/lib/auth-client";
import { cn, safeExternalUrl, toLocalIsoDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const ROLE_OPTIONS: UserRole[] = [
  "Developer",
  "College Student",
  "Student",
  "Freelancer",
  "Entrepreneur",
  "Professional",
  "Creator",
];

const COMMON_TIMEZONES = [
  "UTC",
  "Asia/Kolkata",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Tokyo",
  "Asia/Singapore",
  "Australia/Sydney",
];

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_AVATAR_TYPES = ["image/png", "image/jpeg", "image/webp"];

export function ProfileView() {
  const router = useRouter();
  const profile = useUserProfile();
  const db = useLocalDb();
  const { theme, setTheme } = useTheme();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [draft, setDraft] = useState<UserProfile>(profile);
  const [hasEdits, setHasEdits] = useState(false);
  const [saving, setSaving] = useState(false);

  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const { data: session } = useSession();
  const configured = Boolean(session?.user?.id);

  // Keep draft synced when user hasn't started editing yet
  const viewProfile = hasEdits ? draft : profile;

  const stats = useMemo(() => {
    const activeTasks = db.tasks.filter((t) => !t.deleted_at);
    const completedTasks = activeTasks.filter((t) => t.status === "completed").length;
    const activeProjects = db.projects.filter(
      (p) => !p.deleted_at && p.status !== "completed" && p.status !== "deployed"
    ).length;
    const totalMinutes = db.study_sessions.reduce(
      (acc, s) => acc + s.duration_minutes,
      0
    );
    const bestStreak = db.habits.reduce(
      (max, h) => Math.max(max, calculateHabitStreak(h.id, db.habit_logs)),
      0
    );
    return {
      completedTasks,
      activeProjects,
      studyHours: Number((totalMinutes / 60).toFixed(1)),
      bestStreak,
    };
  }, [db]);

  function updateDraft(patch: Partial<UserProfile>) {
    setDraft((prev) => ({ ...(hasEdits ? prev : profile), ...patch }));
    setHasEdits(true);
  }

  async function hasValidImageSignature(file: File): Promise<boolean> {
    const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    // PNG: 89 50 4E 47
    if (
      header[0] === 0x89 &&
      header[1] === 0x50 &&
      header[2] === 0x4e &&
      header[3] === 0x47
    ) {
      return true;
    }
    // JPEG: FF D8 FF
    if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
      return true;
    }
    // WebP: RIFF....WEBP
    if (
      header[0] === 0x52 &&
      header[1] === 0x49 &&
      header[2] === 0x46 &&
      header[3] === 0x46 &&
      header[8] === 0x57 &&
      header[9] === 0x45 &&
      header[10] === 0x42 &&
      header[11] === 0x50
    ) {
      return true;
    }
    return false;
  }

  async function handleAvatarPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      toast.error("Upload a PNG, JPEG, or WebP image.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error("Avatar must be 2 MB or smaller.");
      return;
    }
    if (!(await hasValidImageSignature(file))) {
      toast.error("File content does not match a valid PNG, JPEG, or WebP image.");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        const saved = saveProfile({ avatarDataUrl: reader.result });
        if (saved.avatarDataUrl === reader.result) {
          setDraft((prev) => ({ ...(hasEdits ? prev : profile), avatarDataUrl: reader.result as string }));
          toast.success("Profile photo updated");
        }
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const displayName = viewProfile.displayName.trim();
    if (displayName.length < 2) {
      toast.error("Display name must be at least 2 characters.");
      return;
    }

    const urlFields = [
      { key: "website", label: "Website" },
      { key: "github", label: "GitHub" },
      { key: "linkedin", label: "LinkedIn" },
    ] as const;

    for (const f of urlFields) {
      const val = viewProfile[f.key].trim();
      if (val && !safeExternalUrl(val)) {
        toast.error(`${f.label} URL must start with http:// or https://`);
        return;
      }
    }

    setSaving(true);
    try {
      const cleanPatch: Partial<UserProfile> = {
        displayName,
        username: viewProfile.username.trim().replace(/^@/, ""),
        email: viewProfile.email.trim(),
        role: viewProfile.role,
        bio: viewProfile.bio.trim(),
        location: viewProfile.location.trim(),
        website: viewProfile.website.trim(),
        github: viewProfile.github.trim(),
        linkedin: viewProfile.linkedin.trim(),
        timezone: viewProfile.timezone,
        dailyTaskGoal: Math.max(1, Math.min(50, viewProfile.dailyTaskGoal)),
        defaultLanding: viewProfile.defaultLanding,
      };

      saveProfile(cleanPatch);

      setHasEdits(false);
      toast.success("Profile saved");
    } catch {
      toast.error("Could not save profile changes.");
    } finally {
      setSaving(false);
    }
  }

  function handleExportJson() {
    const data = readDb();
    const appSettings = readAppSettings();
    const blob = new Blob(
      [JSON.stringify({ profile, settings: appSettings, workspace: data }, null, 2)],
      {
        type: "application/json",
      }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dayflow-profile-backup-${toLocalIsoDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported profile & workspace backup");
  }

  function handlePasswordReset() {
    router.push("/forgot-password");
  }

  async function handleSignOut() {
    try {
      await signOut();
      clearAllUserLocalCaches();
      toast.success("Signed out");
    } catch {
      clearAllUserLocalCaches();
    }
    router.push("/login");
    router.refresh();
  }

  const timezones = COMMON_TIMEZONES.includes(viewProfile.timezone)
    ? COMMON_TIMEZONES
    : [viewProfile.timezone, ...COMMON_TIMEZONES];

  const websiteSafe = safeExternalUrl(profile.website);
  const githubSafe = safeExternalUrl(profile.github);
  const linkedinSafe = safeExternalUrl(profile.linkedin);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Page Title */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Profile
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Manage your identity, preferences, and personal productivity workspace.
          </p>
        </div>
        <Link
          href="/settings"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          Workspace Settings
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      {/* 1. Profile Hero Card */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              {profile.avatarDataUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={profile.avatarDataUrl}
                  alt={profile.displayName}
                  className="h-20 w-20 rounded-2xl border border-border object-cover"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-primary text-2xl font-semibold text-primary-foreground">
                  {getInitials(profile.displayName)}
                </div>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-foreground shadow-[var(--shadow-subtle)] transition-colors hover:bg-surface-muted cursor-pointer"
                aria-label="Upload profile photo"
                title="Change photo"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleAvatarPick}
              />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-lg font-semibold tracking-tight text-foreground">
                  {profile.displayName}
                </h2>
                <Badge variant="accent">{profile.role}</Badge>
              </div>

              {(profile.username || profile.email) && (
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {profile.username && `@${profile.username}`}
                  {profile.username && profile.email && " · "}
                  {profile.email}
                </p>
              )}

              {profile.bio && (
                <p className="mt-2 max-w-lg text-xs leading-relaxed text-foreground/85">
                  {profile.bio}
                </p>
              )}

              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                {profile.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {profile.location}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {profile.timezone}
                </span>
                {websiteSafe && (
                  <a
                    href={websiteSafe}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    <Globe className="h-3 w-3" />
                    Website
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                )}
                {githubSafe && (
                  <a
                    href={githubSafe}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    GitHub
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                )}
                {linkedinSafe && (
                  <a
                    href={linkedinSafe}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    LinkedIn
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {profile.avatarDataUrl && (
            <Button
              variant="ghost"
              size="sm"
              className="self-start sm:self-center text-muted-foreground hover:text-danger"
              onClick={() => {
                saveProfile({ avatarDataUrl: null });
                toast.success("Profile photo removed");
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove photo
            </Button>
          )}
        </div>
      </section>

      {/* 2. Personal Productivity Snapshot */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Tasks Done</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-accent" />
          </div>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-foreground">
            {stats.completedTasks}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Active Projects</span>
            <FolderKanban className="h-3.5 w-3.5 text-muted-foreground/70" />
          </div>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-foreground">
            {stats.activeProjects}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Study Hours</span>
            <BookOpen className="h-3.5 w-3.5 text-info" />
          </div>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-foreground">
            {stats.studyHours.toFixed(1)}h
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Best Streak</span>
            <Flame className="h-3.5 w-3.5 text-warning" />
          </div>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-foreground">
            {stats.bestStreak}d
          </p>
        </div>
      </section>

      {/* 3. Personal Information & Preferences Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-border bg-surface"
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Personal Information
            </h2>
            <p className="text-xs text-muted-foreground">
              Shown across your sidebar and personalized Dashboard greeting.
            </p>
          </div>
          {hasEdits && <Badge variant="warning">Unsaved changes</Badge>}
        </div>

        <div className="space-y-5 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="displayName" className="text-xs font-medium text-foreground">
                Display Name
              </label>
              <Input
                id="displayName"
                value={viewProfile.displayName}
                onChange={(e) => updateDraft({ displayName: e.target.value })}
                placeholder="Your name"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="username" className="text-xs font-medium text-foreground">
                Username
              </label>
              <Input
                id="username"
                value={viewProfile.username}
                onChange={(e) => updateDraft({ username: e.target.value })}
                placeholder="@username"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="email" className="text-xs font-medium text-foreground">
                Email Address
              </label>
              <Input
                id="email"
                type="email"
                value={session?.user?.email || viewProfile.email}
                readOnly
                disabled={Boolean(session?.user?.email)}
                onChange={(e) => updateDraft({ email: e.target.value })}
                placeholder="you@example.com"
                className={session?.user?.email ? "bg-surface-muted/50 text-muted-foreground" : undefined}
              />
              {session?.user?.email && (
                <p className="text-[11px] text-muted-foreground">
                  Managed by your sign-in account. Contact support to change login email.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="role" className="text-xs font-medium text-foreground">
                Role
              </label>
              <select
                id="role"
                value={viewProfile.role}
                onChange={(e) =>
                  updateDraft({ role: e.target.value as UserRole })
                }
                className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
              >
                {ROLE_OPTIONS.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bio" className="text-xs font-medium text-foreground">
              Bio / Focus Motto
            </label>
            <Textarea
              id="bio"
              value={viewProfile.bio}
              onChange={(e) => updateDraft({ bio: e.target.value })}
              placeholder="A short note about what you're building, studying, or aiming for..."
              rows={2}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="location" className="text-xs font-medium text-foreground">
                Location
              </label>
              <Input
                id="location"
                value={viewProfile.location}
                onChange={(e) => updateDraft({ location: e.target.value })}
                placeholder="Mumbai, India"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="website" className="text-xs font-medium text-foreground">
                Website / Portfolio
              </label>
              <Input
                id="website"
                value={viewProfile.website}
                onChange={(e) => updateDraft({ website: e.target.value })}
                placeholder="https://yoursite.com"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="github" className="text-xs font-medium text-foreground">
                GitHub URL
              </label>
              <Input
                id="github"
                value={viewProfile.github}
                onChange={(e) => updateDraft({ github: e.target.value })}
                placeholder="https://github.com/username"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="linkedin" className="text-xs font-medium text-foreground">
                LinkedIn URL
              </label>
              <Input
                id="linkedin"
                value={viewProfile.linkedin}
                onChange={(e) => updateDraft({ linkedin: e.target.value })}
                placeholder="https://linkedin.com/in/username"
              />
            </div>
          </div>

          <div className="border-t border-border pt-5">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Workspace Preferences
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="timezone" className="text-xs font-medium text-foreground">
                  Timezone
                </label>
                <div className="flex gap-1.5">
                  <select
                    id="timezone"
                    value={viewProfile.timezone}
                    onChange={(e) => updateDraft({ timezone: e.target.value })}
                    className="flex h-9 min-w-0 flex-1 rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground"
                  >
                    {timezones.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="defaultLanding" className="text-xs font-medium text-foreground">
                  Default Start Page
                </label>
                <select
                  id="defaultLanding"
                  value={viewProfile.defaultLanding}
                  onChange={(e) =>
                    updateDraft({
                      defaultLanding: e.target.value as UserProfile["defaultLanding"],
                    })
                  }
                  className="flex h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground"
                >
                  <option value="/dashboard">Dashboard</option>
                  <option value="/tasks">My Tasks</option>
                  <option value="/notes">Notes</option>
                  <option value="/calendar">Calendar</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="dailyTaskGoal" className="text-xs font-medium text-foreground">
                  Daily Task Goal
                </label>
                <Input
                  id="dailyTaskGoal"
                  type="number"
                  min={1}
                  max={50}
                  value={viewProfile.dailyTaskGoal}
                  onChange={(e) =>
                    updateDraft({ dailyTaskGoal: Number(e.target.value) || 1 })
                  }
                />
              </div>
            </div>

            <div className="mt-4 space-y-1.5">
              <span className="text-xs font-medium text-foreground">Theme</span>
              <div className="grid max-w-sm grid-cols-3 gap-2">
                {[
                  { id: "light", label: "Light", icon: Sun },
                  { id: "dark", label: "Dark", icon: Moon },
                  { id: "system", label: "System", icon: Monitor },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = mounted && theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTheme(opt.id)}
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-surface text-foreground hover:bg-surface-muted"
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border bg-surface-muted/30 px-6 py-3.5">
          {hasEdits && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setDraft(profile);
                setHasEdits(false);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Discard
            </Button>
          )}
          <Button type="submit" variant="default" size="sm" disabled={saving}>
            <Save className="h-3.5 w-3.5" />
            Save Profile
          </Button>
        </div>
      </form>

      {/* 4. Account & Security */}
      <section className="rounded-2xl border border-border bg-surface p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <ShieldCheck className="h-4 w-4 text-accent" />
              Account &amp; Security
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {configured
                ? "Signed in with Better Auth. Profile and workspace data sync to Neon PostgreSQL."
                : "Running in local browser mode. Sign in to sync with Neon PostgreSQL."}
            </p>
          </div>
          <Badge variant={configured ? "accent" : "default"}>
            {configured ? "Neon Connected" : "Local Mode"}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button variant="outline" size="sm" onClick={() => void handlePasswordReset()}>
            <KeyRound className="h-3.5 w-3.5" />
            Reset Password
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportJson}>
            <Download className="h-3.5 w-3.5" />
            Export Profile &amp; Data
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void handleSignOut()}
            className="text-danger hover:bg-danger-soft hover:text-danger"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </Button>
        </div>
      </section>
    </div>
  );
}
