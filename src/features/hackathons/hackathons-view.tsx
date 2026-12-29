"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Trophy,
  Plus,
  Search,
  CalendarDays,
  ExternalLink,
  MapPin,
  Users,
  Trash2,
  Pencil,
  X,
  LayoutGrid,
  List,
  Rocket,
  Clock,
  Globe,
  Building2,
} from "lucide-react";
import {
  createHackathon,
  restoreItem,
  softDeleteHackathon,
  updateHackathon,
} from "@/lib/storage/local-store";
import { useLocalDb } from "@/lib/storage/use-local-db";
import { notifySuccess } from "@/lib/storage/settings-store";
import {
  HACKATHON_MODES,
  HACKATHON_STATUSES,
  type HackathonMode,
  type HackathonRecord,
  type HackathonStatus,
} from "@/lib/storage/types";
import {
  cn,
  formatShortDate,
  safeExternalUrl,
  toLocalIsoDate,
} from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

type SortMode = "soonest" | "reg_deadline" | "recent";
type ViewLayout = "cards" | "list";

const STATUS_BADGE_VARIANT: Record<
  HackathonStatus,
  "default" | "accent" | "danger" | "warning" | "info"
> = {
  interested: "default",
  registered: "info",
  shortlisted: "accent",
  in_progress: "warning",
  submitted: "accent",
  won: "accent",
  completed: "default",
  missed: "danger",
};

const MODE_LABEL: Record<HackathonMode, string> = {
  online: "Online",
  in_person: "In-Person",
  hybrid: "Hybrid",
};

const STATUS_LABEL: Record<HackathonStatus, string> = {
  interested: "Interested",
  registered: "Registered",
  shortlisted: "Shortlisted",
  in_progress: "In Progress",
  submitted: "Submitted",
  won: "Won",
  completed: "Completed",
  missed: "Missed",
};

function diffDays(fromIso: string, toIso: string): number {
  const from = new Date(`${fromIso}T00:00:00`).getTime();
  const to = new Date(`${toIso}T00:00:00`).getTime();
  return Math.round((to - from) / 86_400_000);
}

function getCountdownInfo(
  h: HackathonRecord,
  today: string
): { label: string; tone: "default" | "warning" | "danger" | "accent" } | null {
  if (
    h.status === "submitted" ||
    h.status === "won" ||
    h.status === "completed" ||
    h.status === "missed"
  ) {
    return null;
  }

  if (h.start_date && h.end_date && today >= h.start_date && today <= h.end_date) {
    return { label: "Live now", tone: "accent" };
  }

  if (h.registration_deadline && h.status === "interested") {
    const regDays = diffDays(today, h.registration_deadline);
    if (regDays === 0) return { label: "Reg closes today", tone: "danger" };
    if (regDays > 0 && regDays <= 7) {
      return {
        label: regDays === 1 ? "Reg closes tomorrow" : `Reg closes in ${regDays}d`,
        tone: "warning",
      };
    }
    if (regDays < 0) return { label: "Reg closed", tone: "danger" };
  }

  if (h.start_date) {
    const days = diffDays(today, h.start_date);
    if (days === 0) return { label: "Starts today", tone: "accent" };
    if (days === 1) return { label: "Starts tomorrow", tone: "warning" };
    if (days > 1) {
      return {
        label: `In ${days}d`,
        tone: days <= 7 ? "warning" : "default",
      };
    }
    if (!h.end_date || today > h.end_date) {
      return { label: "Past event", tone: "default" };
    }
  }

  return null;
}

function formatDateRange(start: string | null, end: string | null): string {
  if (start && end && start !== end) {
    return `${formatShortDate(start)} – ${formatShortDate(end)}`;
  }
  if (start) return formatShortDate(start);
  if (end) return `Ends ${formatShortDate(end)}`;
  return "";
}

interface HackathonFormState {
  name: string;
  organizer: string;
  platformUrl: string;
  mode: HackathonMode;
  location: string;
  status: HackathonStatus;
  registrationDeadline: string;
  startDate: string;
  endDate: string;
  teamName: string;
  teamSize: string;
  prizePool: string;
  theme: string;
  idea: string;
  notes: string;
  projectId: string;
}

function makeEmptyForm(): HackathonFormState {
  return {
    name: "",
    organizer: "",
    platformUrl: "",
    mode: "online",
    location: "",
    status: "interested",
    registrationDeadline: "",
    startDate: "",
    endDate: "",
    teamName: "",
    teamSize: "1",
    prizePool: "",
    theme: "",
    idea: "",
    notes: "",
    projectId: "",
  };
}

function formFromRecord(h: HackathonRecord): HackathonFormState {
  return {
    name: h.name,
    organizer: h.organizer,
    platformUrl: h.platform_url,
    mode: h.mode,
    location: h.location,
    status: h.status,
    registrationDeadline: h.registration_deadline ?? "",
    startDate: h.start_date ?? "",
    endDate: h.end_date ?? "",
    teamName: h.team_name,
    teamSize: String(h.team_size || 1),
    prizePool: h.prize_pool,
    theme: h.theme,
    idea: h.idea,
    notes: h.notes,
    projectId: h.project_id ?? "",
  };
}

export function HackathonsView() {
  const db = useLocalDb();
  const today = useMemo(() => toLocalIsoDate(), []);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [modeFilter, setModeFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortMode>("soonest");
  const [layout, setLayout] = useState<ViewLayout>("cards");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<HackathonRecord | null>(null);
  const [detailTarget, setDetailTarget] = useState<HackathonRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HackathonRecord | null>(null);

  const activeProjects = useMemo(
    () => db.projects.filter((p) => !p.deleted_at),
    [db.projects]
  );

  const projectMap = useMemo(
    () => new Map(activeProjects.map((p) => [p.id, p.name])),
    [activeProjects]
  );

  const activeHackathons = useMemo(
    () => db.hackathons.filter((h) => !h.deleted_at),
    [db.hackathons]
  );

  const stats = useMemo(() => {
    const in14 = new Date(`${today}T00:00:00`);
    in14.setDate(in14.getDate() + 14);
    const in14Iso = toLocalIsoDate(in14);

    let upcoming = 0;
    let registered = 0;
    let closingSoon = 0;
    let submittedOrWon = 0;

    for (const h of activeHackathons) {
      const isClosed =
        h.status === "submitted" ||
        h.status === "won" ||
        h.status === "completed" ||
        h.status === "missed";
      if (!isClosed && ((h.start_date && h.start_date >= today) || (h.end_date && h.end_date >= today))) {
        upcoming += 1;
      }
      if (
        h.status === "registered" ||
        h.status === "shortlisted" ||
        h.status === "in_progress"
      ) {
        registered += 1;
      }
      if (
        h.status === "interested" &&
        h.registration_deadline &&
        h.registration_deadline >= today &&
        h.registration_deadline <= in14Iso
      ) {
        closingSoon += 1;
      }
      if (h.status === "submitted" || h.status === "won") {
        submittedOrWon += 1;
      }
    }

    return { upcoming, registered, closingSoon, submittedOrWon };
  }, [activeHackathons, today]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = activeHackathons.filter((h) => {
      if (statusFilter !== "all" && h.status !== statusFilter) return false;
      if (modeFilter !== "all" && h.mode !== modeFilter) return false;
      if (q) {
        const hay = [
          h.name,
          h.organizer,
          h.theme,
          h.location,
          h.team_name,
          h.idea,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "recent") {
        return b.created_at.localeCompare(a.created_at);
      }
      if (sortBy === "reg_deadline") {
        const ad = a.registration_deadline ?? "9999-12-31";
        const bd = b.registration_deadline ?? "9999-12-31";
        if (ad !== bd) return ad.localeCompare(bd);
        return b.updated_at.localeCompare(a.updated_at);
      }
      // soonest event date (upcoming first, past later, undated last)
      const aDate = a.start_date ?? a.registration_deadline ?? "9999-12-31";
      const bDate = b.start_date ?? b.registration_deadline ?? "9999-12-31";
      if (aDate !== bDate) return aDate.localeCompare(bDate);
      return b.updated_at.localeCompare(a.updated_at);
    });
  }, [activeHackathons, search, statusFilter, modeFilter, sortBy]);

  const liveDetail = detailTarget
    ? activeHackathons.find((h) => h.id === detailTarget.id) ?? null
    : null;

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(record: HackathonRecord) {
    setEditing(record);
    setDetailTarget(null);
    setFormOpen(true);
  }

  function handleStatusChange(id: string, nextStatus: HackathonStatus) {
    updateHackathon(id, { status: nextStatus });
    notifySuccess(`Moved to ${STATUS_LABEL[nextStatus]}`);
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const removed = deleteTarget;
    softDeleteHackathon(removed.id);
    setDeleteTarget(null);
    if (detailTarget?.id === removed.id) setDetailTarget(null);
    toast.success(`Moved "${removed.name}" to Trash`, {
      action: {
        label: "Undo",
        onClick: () => restoreItem("hackathon", removed.id),
      },
    });
  }

  return (
    <div className="space-y-5">
      {/* Compact Stats Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Upcoming", value: stats.upcoming, icon: CalendarDays },
          { label: "Registered / Active", value: stats.registered, icon: Users },
          { label: "Reg closing (14d)", value: stats.closingSoon, icon: Clock },
          { label: "Submitted / Won", value: stats.submittedOrWon, icon: Trophy },
        ].map((stat) => (
          <Card key={stat.label} className="px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-medium text-muted-foreground">
                {stat.label}
              </span>
              <stat.icon className="h-3.5 w-3.5 text-muted-foreground/80" />
            </div>
            <p className="mt-1 text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {stat.value}
            </p>
          </Card>
        ))}
      </div>

      {/* Controls Toolbar */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search hackathons..."
              aria-label="Search hackathons"
              className="h-8 w-52 pl-8 text-xs"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
          >
            <option value="all">All statuses</option>
            {HACKATHON_STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            aria-label="Filter by mode"
            className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
          >
            <option value="all">All modes</option>
            {HACKATHON_MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
            aria-label="Sort hackathons"
            className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
          >
            <option value="soonest">Sort: Soonest</option>
            <option value="reg_deadline">Sort: Reg deadline</option>
            <option value="recent">Sort: Recently added</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-md border border-border bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setLayout("cards")}
              aria-label="Card view"
              className={cn(
                "rounded-[4px] p-1.5 transition-colors cursor-pointer",
                layout === "cards"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setLayout("list")}
              aria-label="List view"
              className={cn(
                "rounded-[4px] p-1.5 transition-colors cursor-pointer",
                layout === "list"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>

          <Button variant="accent" size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" />
            Add Hackathon
          </Button>
        </div>
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Trophy className="h-5 w-5" />}
          title={
            activeHackathons.length === 0
              ? "No hackathons tracked yet"
              : "No hackathons match your filters"
          }
          description={
            activeHackathons.length === 0
              ? "Track upcoming hackathons, registration deadlines, team details, ideas, and prize pools in one place. Dates sync automatically to your Calendar."
              : "Try clearing your search query or adjusting the status and mode filters."
          }
          action={
            activeHackathons.length === 0 ? (
              <Button variant="accent" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" />
                Track First Hackathon
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                  setModeFilter("all");
                }}
              >
                Clear filters
              </Button>
            )
          }
        />
      ) : layout === "cards" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((h) => {
            const countdown = getCountdownInfo(h, today);
            const dateRange = formatDateRange(h.start_date, h.end_date);
            const extUrl = safeExternalUrl(h.platform_url);
            const projectName = h.project_id ? projectMap.get(h.project_id) : null;

            return (
              <Card
                key={h.id}
                className="flex flex-col justify-between p-4 transition-colors hover:border-border-strong"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailTarget(h)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <h3 className="truncate text-sm font-semibold text-foreground hover:underline">
                        {h.name}
                      </h3>
                      {h.organizer && (
                        <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
                          {h.organizer}
                        </p>
                      )}
                    </button>
                    <Badge variant={STATUS_BADGE_VARIANT[h.status]}>
                      {STATUS_LABEL[h.status]}
                    </Badge>
                  </div>

                  {/* Metadata Chips */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded bg-surface-muted px-1.5 py-0.5 text-[10.5px] font-medium text-muted-foreground">
                      {h.mode === "online" ? (
                        <Globe className="h-3 w-3" />
                      ) : (
                        <Building2 className="h-3 w-3" />
                      )}
                      {MODE_LABEL[h.mode]}
                    </span>
                    {h.theme && (
                      <span className="rounded bg-surface-muted px-1.5 py-0.5 text-[10.5px] font-medium text-foreground/80">
                        {h.theme}
                      </span>
                    )}
                    {h.prize_pool && (
                      <span className="inline-flex items-center gap-1 rounded bg-surface-muted px-1.5 py-0.5 text-[10.5px] font-medium text-foreground/80">
                        <Trophy className="h-3 w-3 text-accent" />
                        {h.prize_pool}
                      </span>
                    )}
                    {countdown && (
                      <Badge variant={countdown.tone}>{countdown.label}</Badge>
                    )}
                  </div>

                  {/* Dates */}
                  <div className="space-y-1 text-[11.5px] text-muted-foreground">
                    {h.registration_deadline && (
                      <p className="flex items-center gap-1.5">
                        <Clock className="h-3 w-3 shrink-0" />
                        <span>
                          Reg deadline:{" "}
                          <span className="font-medium text-foreground">
                            {formatShortDate(h.registration_deadline)}
                          </span>
                        </span>
                      </p>
                    )}
                    {dateRange && (
                      <p className="flex items-center gap-1.5">
                        <CalendarDays className="h-3 w-3 shrink-0" />
                        <span>
                          Event:{" "}
                          <span className="font-medium text-foreground">
                            {dateRange}
                          </span>
                        </span>
                      </p>
                    )}
                    {h.location && (
                      <p className="flex items-center gap-1.5 truncate">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">{h.location}</span>
                      </p>
                    )}
                    {(h.team_name || h.team_size > 1) && (
                      <p className="flex items-center gap-1.5 truncate">
                        <Users className="h-3 w-3 shrink-0" />
                        <span className="truncate">
                          {h.team_name || "Team"} · {h.team_size}{" "}
                          {h.team_size === 1 ? "member" : "members"}
                        </span>
                      </p>
                    )}
                  </div>

                  {h.idea && (
                    <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {h.idea}
                    </p>
                  )}

                  {projectName && h.project_id && (
                    <Link
                      href={`/projects/${h.project_id}`}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
                    >
                      <Rocket className="h-3 w-3" />
                      {projectName}
                    </Link>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-2.5">
                  <select
                    value={h.status}
                    onChange={(e) =>
                      handleStatusChange(h.id, e.target.value as HackathonStatus)
                    }
                    aria-label={`Change status for ${h.name}`}
                    className="h-7 rounded-md border border-border bg-surface px-2 text-[11px] text-foreground"
                  >
                    {HACKATHON_STATUSES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1">
                    {extUrl && (
                      <a
                        href={extUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                        aria-label={`Open ${h.name} website`}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(h)}
                      className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground cursor-pointer"
                      aria-label={`Edit ${h.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(h)}
                      className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger cursor-pointer"
                      aria-label={`Delete ${h.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/40 text-[11px] font-medium text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">Hackathon</th>
                <th className="px-3 py-2.5">Mode</th>
                <th className="px-3 py-2.5">Reg Deadline</th>
                <th className="px-3 py-2.5">Event Dates</th>
                <th className="px-3 py-2.5">Prize</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((h) => {
                const countdown = getCountdownInfo(h, today);
                const extUrl = safeExternalUrl(h.platform_url);
                return (
                  <tr
                    key={h.id}
                    className="transition-colors hover:bg-surface-muted/35"
                  >
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setDetailTarget(h)}
                        className="text-left cursor-pointer"
                      >
                        <p className="font-medium text-foreground hover:underline">
                          {h.name}
                        </p>
                        {(h.organizer || h.theme) && (
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {[h.organizer, h.theme].filter(Boolean).join(" · ")}
                          </p>
                        )}
                      </button>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {MODE_LABEL[h.mode]}
                    </td>
                    <td className="px-3 py-3 tabular-nums text-foreground">
                      {h.registration_deadline
                        ? formatShortDate(h.registration_deadline)
                        : "—"}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="tabular-nums text-foreground">
                          {formatDateRange(h.start_date, h.end_date) || "—"}
                        </span>
                        {countdown && (
                          <Badge variant={countdown.tone}>{countdown.label}</Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {h.prize_pool || "—"}
                    </td>
                    <td className="px-3 py-3">
                      <select
                        value={h.status}
                        onChange={(e) =>
                          handleStatusChange(
                            h.id,
                            e.target.value as HackathonStatus
                          )
                        }
                        aria-label={`Status for ${h.name}`}
                        className="h-7 rounded-md border border-border bg-surface px-2 text-[11px] text-foreground"
                      >
                        {HACKATHON_STATUSES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {extUrl && (
                          <a
                            href={extUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded p-1 text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                            aria-label={`Open ${h.name} website`}
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(h)}
                          className="rounded p-1 text-muted-foreground hover:bg-surface-muted hover:text-foreground cursor-pointer"
                          aria-label={`Edit ${h.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(h)}
                          className="rounded p-1 text-muted-foreground hover:bg-danger-soft hover:text-danger cursor-pointer"
                          aria-label={`Delete ${h.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {/* Detail Modal */}
      {liveDetail && (
        <HackathonDetailModal
          hackathon={liveDetail}
          today={today}
          projectName={
            liveDetail.project_id
              ? projectMap.get(liveDetail.project_id) ?? null
              : null
          }
          onClose={() => setDetailTarget(null)}
          onEdit={() => openEdit(liveDetail)}
          onDelete={() => setDeleteTarget(liveDetail)}
          onStatusChange={(next) => handleStatusChange(liveDetail.id, next)}
        />
      )}

      {/* Create / Edit Modal */}
      {formOpen && (
        <HackathonFormModal
          key={editing?.id ?? "new"}
          editing={editing}
          projects={activeProjects}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
        />
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Move "${deleteTarget?.name ?? ""}" to Trash?`}
        description="You can restore this hackathon anytime from Trash."
        confirmLabel="Move to Trash"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function HackathonDetailModal({
  hackathon,
  today,
  projectName,
  onClose,
  onEdit,
  onDelete,
  onStatusChange,
}: {
  hackathon: HackathonRecord;
  today: string;
  projectName: string | null;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onStatusChange: (status: HackathonStatus) => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const countdown = getCountdownInfo(hackathon, today);
  const extUrl = safeExternalUrl(hackathon.platform_url);
  const dateRange = formatDateRange(hackathon.start_date, hackathon.end_date);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={hackathon.name}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-xl border border-border bg-surface shadow-[var(--shadow-popover)]">
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                {hackathon.name}
              </h2>
              {countdown && (
                <Badge variant={countdown.tone}>{countdown.label}</Badge>
              )}
            </div>
            {hackathon.organizer && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                Organized by {hackathon.organizer}
              </p>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="Close details"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <p className="text-[11px] text-muted-foreground">Status</p>
              <select
                value={hackathon.status}
                onChange={(e) =>
                  onStatusChange(e.target.value as HackathonStatus)
                }
                className="mt-1 h-8 w-full rounded-md border border-border bg-surface px-2 text-xs text-foreground"
              >
                {HACKATHON_STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Mode</p>
              <p className="mt-2 font-medium text-foreground">
                {MODE_LABEL[hackathon.mode]}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Prize pool</p>
              <p className="mt-2 font-medium text-foreground">
                {hackathon.prize_pool || "—"}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Reg deadline</p>
              <p className="mt-1 font-medium tabular-nums text-foreground">
                {hackathon.registration_deadline
                  ? formatShortDate(hackathon.registration_deadline)
                  : "—"}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Event dates</p>
              <p className="mt-1 font-medium tabular-nums text-foreground">
                {dateRange || "—"}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Team</p>
              <p className="mt-1 font-medium text-foreground">
                {hackathon.team_name
                  ? `${hackathon.team_name} (${hackathon.team_size})`
                  : `${hackathon.team_size} ${hackathon.team_size === 1 ? "member" : "members"}`}
              </p>
            </div>
          </div>

          {(hackathon.location || hackathon.theme || projectName) && (
            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3 text-muted-foreground">
              {hackathon.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {hackathon.location}
                </span>
              )}
              {hackathon.theme && (
                <Badge>{hackathon.theme}</Badge>
              )}
              {projectName && hackathon.project_id && (
                <Link
                  href={`/projects/${hackathon.project_id}`}
                  className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                >
                  <Rocket className="h-3.5 w-3.5" />
                  Linked project: {projectName}
                </Link>
              )}
            </div>
          )}

          {hackathon.idea && (
            <div className="border-t border-border pt-3">
              <p className="mb-1 text-[11px] font-medium text-muted-foreground">
                Project Idea / Pitch
              </p>
              <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-foreground">
                {hackathon.idea}
              </p>
            </div>
          )}

          {hackathon.notes && (
            <div className="border-t border-border pt-3">
              <p className="mb-1 text-[11px] font-medium text-muted-foreground">
                Prep Notes &amp; Links
              </p>
              <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-foreground">
                {hackathon.notes}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <div className="flex items-center gap-2">
              {extUrl && (
                <a
                  href={extUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Event Website
                </a>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={onDelete}
                className="text-danger hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
              <Button size="sm" variant="default" onClick={onEdit}>
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function HackathonFormModal({
  editing,
  projects,
  onClose,
}: {
  editing: HackathonRecord | null;
  projects: Array<{ id: string; name: string }>;
  onClose: () => void;
}) {
  const [form, setForm] = useState<HackathonFormState>(() =>
    editing ? formFromRecord(editing) : makeEmptyForm()
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function setField<K extends keyof HackathonFormState>(
    key: K,
    value: HackathonFormState[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      toast.error("Please enter a hackathon name.");
      return;
    }
    const urlTrimmed = form.platformUrl.trim();
    if (urlTrimmed && !safeExternalUrl(urlTrimmed)) {
      toast.error("Please enter a valid http:// or https:// website URL.");
      return;
    }
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      toast.error("End date cannot be earlier than start date.");
      return;
    }
    const sizeNum = Math.min(20, Math.max(1, Math.round(Number(form.teamSize) || 1)));

    const payload = {
      name: trimmedName,
      organizer: form.organizer,
      platform_url: urlTrimmed,
      mode: form.mode,
      location: form.location,
      status: form.status,
      registration_deadline: form.registrationDeadline || null,
      start_date: form.startDate || null,
      end_date: form.endDate || null,
      team_name: form.teamName,
      team_size: sizeNum,
      prize_pool: form.prizePool,
      theme: form.theme,
      idea: form.idea,
      notes: form.notes,
      project_id: form.projectId || null,
    };

    if (editing) {
      updateHackathon(editing.id, payload);
      notifySuccess("Hackathon updated");
    } else {
      createHackathon(payload);
      notifySuccess("Hackathon added");
    }
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editing ? "Edit Hackathon" : "Add Hackathon"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-surface shadow-[var(--shadow-popover)]">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="text-sm font-semibold text-foreground">
            {editing ? "Edit Hackathon" : "Add Hackathon"}
          </h2>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Hackathon Name *
              </label>
              <Input
                autoFocus
                required
                value={form.name}
                onChange={(e) => setField("name", e.target.value)}
                placeholder="e.g., Smart India Hackathon 2026"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Organizer / Platform
              </label>
              <Input
                value={form.organizer}
                onChange={(e) => setField("organizer", e.target.value)}
                placeholder="e.g., Devfolio, MLH, Devpost"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Event / Registration URL
              </label>
              <Input
                type="url"
                value={form.platformUrl}
                onChange={(e) => setField("platformUrl", e.target.value)}
                placeholder="https://..."
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setField("status", e.target.value as HackathonStatus)
                }
                className="h-9 w-full rounded-md border border-border bg-surface px-3 text-[13px] text-foreground"
              >
                {HACKATHON_STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Mode
              </label>
              <select
                value={form.mode}
                onChange={(e) =>
                  setField("mode", e.target.value as HackathonMode)
                }
                className="h-9 w-full rounded-md border border-border bg-surface px-3 text-[13px] text-foreground"
              >
                {HACKATHON_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Registration Deadline
              </label>
              <Input
                type="date"
                value={form.registrationDeadline}
                onChange={(e) =>
                  setField("registrationDeadline", e.target.value)
                }
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                  Start Date
                </label>
                <Input
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setField("startDate", e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                  End Date
                </label>
                <Input
                  type="date"
                  value={form.endDate}
                  onChange={(e) => setField("endDate", e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Location / Venue
              </label>
              <Input
                value={form.location}
                onChange={(e) => setField("location", e.target.value)}
                placeholder="e.g., Pune / Remote"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Theme / Track
              </label>
              <Input
                value={form.theme}
                onChange={(e) => setField("theme", e.target.value)}
                placeholder="e.g., AI / HealthTech / Open"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Prize Pool
              </label>
              <Input
                value={form.prizePool}
                onChange={(e) => setField("prizePool", e.target.value)}
                placeholder="e.g., ₹1,00,000 or $5,000"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                  Team Name
                </label>
                <Input
                  value={form.teamName}
                  onChange={(e) => setField("teamName", e.target.value)}
                  placeholder="Optional"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                  Size
                </label>
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={form.teamSize}
                  onChange={(e) => setField("teamSize", e.target.value)}
                />
              </div>
            </div>

            {projects.length > 0 && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                  Linked DAYFLOW Project
                </label>
                <select
                  value={form.projectId}
                  onChange={(e) => setField("projectId", e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-surface px-3 text-[13px] text-foreground"
                >
                  <option value="">None</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Idea / Pitch
              </label>
              <Textarea
                rows={2}
                value={form.idea}
                onChange={(e) => setField("idea", e.target.value)}
                placeholder="What are you planning to build?"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Prep Notes &amp; Checklist
              </label>
              <Textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setField("notes", e.target.value)}
                placeholder="Rules, Discord link, tech stack, teammates' roles, submission notes..."
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" size="sm">
              {editing ? "Save Changes" : "Create Hackathon"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
