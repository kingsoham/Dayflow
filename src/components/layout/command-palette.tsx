"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Zap,
  ArrowRight,
  Moon,
  Sun,
  X,
  CheckSquare,
  Rocket,
  Trophy,
  StickyNote,
  BookOpen,
  Folder,
  Inbox,
  Calendar,
  User,
  Trash2,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useLocalDb } from "@/lib/storage/use-local-db";
import { cn } from "@/lib/utils";
import { MAIN_NAV_ITEMS } from "./nav-items";

export function CommandPalette({
  open,
  onClose,
  onOpenCapture,
}: {
  open: boolean;
  onClose: () => void;
  onOpenCapture: () => void;
}) {
  const router = useRouter();
  const db = useLocalDb();
  const { resolvedTheme, setTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const actions = useMemo(() => {
    const quick = [
      {
        id: "capture",
        label: "Quick Capture to Inbox",
        group: "Actions",
        icon: Zap,
        run: () => {
          onClose();
          onOpenCapture();
        },
      },
      {
        id: "theme",
        label: `Switch to ${resolvedTheme === "dark" ? "Light" : "Dark"} Mode`,
        group: "Actions",
        icon: resolvedTheme === "dark" ? Sun : Moon,
        run: () => {
          setTheme(resolvedTheme === "dark" ? "light" : "dark");
          onClose();
        },
      },
    ];

    const pages = [
      ...MAIN_NAV_ITEMS.map((item) => ({
        id: item.href,
        label: item.label,
        group: "Navigation",
        icon: item.icon,
        run: () => {
          router.push(item.href);
          onClose();
        },
      })),
      {
        id: "/profile",
        label: "Profile",
        group: "Navigation",
        icon: User,
        run: () => {
          router.push("/profile");
          onClose();
        },
      },
      {
        id: "/trash",
        label: "Trash",
        group: "Navigation",
        icon: Trash2,
        run: () => {
          router.push("/trash");
          onClose();
        },
      },
    ];

    const all = [...quick, ...pages];
    const q = query.trim().toLowerCase();
    if (!q) return all;

    const activeSubjectIds = new Set(
      db.subjects.filter((s) => !s.deleted_at).map((s) => s.id)
    );
    const activeChapterIds = new Set(
      db.chapters
        .filter((c) => !c.deleted_at && activeSubjectIds.has(c.subject_id))
        .map((c) => c.id)
    );

    const entityHits = [
      ...db.tasks
        .filter((t) => !t.deleted_at && t.title.toLowerCase().includes(q))
        .slice(0, 4)
        .map((t) => ({
          id: `task-${t.id}`,
          label: `Task: ${t.title}`,
          group: "Tasks",
          icon: CheckSquare,
          run: () => {
            router.push("/tasks");
            onClose();
          },
        })),
      ...db.projects
        .filter((p) => !p.deleted_at && p.name.toLowerCase().includes(q))
        .slice(0, 4)
        .map((p) => ({
          id: `proj-${p.id}`,
          label: `Project: ${p.name}`,
          group: "Projects",
          icon: Rocket,
          run: () => {
            router.push(`/projects/${p.id}`);
            onClose();
          },
        })),
      ...db.hackathons
        .filter(
          (h) =>
            !h.deleted_at &&
            (h.name.toLowerCase().includes(q) ||
              h.organizer.toLowerCase().includes(q) ||
              h.theme.toLowerCase().includes(q))
        )
        .slice(0, 4)
        .map((h) => ({
          id: `hack-${h.id}`,
          label: `Hackathon: ${h.name}`,
          group: "Hackathons",
          icon: Trophy,
          run: () => {
            router.push("/hackathons");
            onClose();
          },
        })),
      ...db.notes
        .filter(
          (n) =>
            !n.deleted_at &&
            (n.title.toLowerCase().includes(q) ||
              n.content.toLowerCase().includes(q))
        )
        .slice(0, 4)
        .map((n) => ({
          id: `note-${n.id}`,
          label: `Note: ${n.title || "Untitled note"}`,
          group: "Notes",
          icon: StickyNote,
          run: () => {
            router.push(`/notes/${n.id}`);
            onClose();
          },
        })),
      ...db.study_topics
        .filter(
          (tp) =>
            !tp.deleted_at &&
            activeChapterIds.has(tp.chapter_id) &&
            tp.title.toLowerCase().includes(q)
        )
        .slice(0, 3)
        .map((tp) => ({
          id: `topic-${tp.id}`,
          label: `Topic: ${tp.title}`,
          group: "Studies",
          icon: BookOpen,
          run: () => {
            router.push("/studies");
            onClose();
          },
        })),
      ...db.folders
        .filter((f) => !f.deleted_at && f.name.toLowerCase().includes(q))
        .slice(0, 3)
        .map((f) => ({
          id: `folder-${f.id}`,
          label: `Folder: ${f.name}`,
          group: "Folders",
          icon: Folder,
          run: () => {
            router.push("/workspace");
            onClose();
          },
        })),
      ...db.inbox
        .filter((i) => !i.deleted_at && i.title.toLowerCase().includes(q))
        .slice(0, 3)
        .map((i) => ({
          id: `inbox-${i.id}`,
          label: `Inbox: ${i.title}`,
          group: "Inbox",
          icon: Inbox,
          run: () => {
            router.push("/inbox");
            onClose();
          },
        })),
      ...db.calendar_events
        .filter((e) => !e.deleted_at && e.title.toLowerCase().includes(q))
        .slice(0, 3)
        .map((e) => ({
          id: `ev-${e.id}`,
          label: `Event: ${e.title}`,
          group: "Calendar",
          icon: Calendar,
          run: () => {
            router.push("/calendar");
            onClose();
          },
        })),
    ];

    return [
      ...entityHits,
      ...all.filter((item) => item.label.toLowerCase().includes(q)),
    ];
  }, [query, resolvedTheme, router, onClose, onOpenCapture, setTheme, db]);

  function handleClose() {
    setQuery("");
    setActiveIndex(0);
    onClose();
  }

  const safeActiveIndex =
    actions.length === 0 ? 0 : Math.min(activeIndex, actions.length - 1);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setQuery("");
        setActiveIndex(0);
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) =>
          actions.length === 0 ? 0 : (prev + 1) % actions.length
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          actions.length === 0 ? 0 : (prev - 1 + actions.length) % actions.length
        );
      } else if (e.key === "Enter" && actions[safeActiveIndex]) {
        e.preventDefault();
        actions[safeActiveIndex].run();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, actions, safeActiveIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Global Search and Command Palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-border bg-surface shadow-[var(--shadow-popover)]">
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search tasks, notes, projects, or actions..."
            aria-label="Search DAYFLOW"
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <button
            type="button"
            onClick={handleClose}
            className="rounded-md p-1 text-muted-foreground hover:bg-surface-muted hover:text-foreground cursor-pointer"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {actions.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-muted-foreground">
              No matching tasks, notes, projects, pages, or actions found.
            </p>
          ) : (
            <div className="space-y-1">
              {actions.map((action, idx) => {
                const Icon = action.icon;
                const isActive = idx === safeActiveIndex;
                return (
                  <button
                    key={action.id}
                    type="button"
                    onClick={action.run}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-foreground transition-colors cursor-pointer",
                      isActive ? "bg-surface-muted" : "hover:bg-surface-muted"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">{action.label}</span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
