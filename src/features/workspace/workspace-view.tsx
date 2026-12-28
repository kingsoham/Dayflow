"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Code,
  Folder,
  FolderPlus,
  FolderTree,
  Lightbulb,
  Pencil,
  Plus,
  Rocket,
  Search,
  Star,
  StickyNote,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  calculateProjectProgress,
  createFolder,
  createNote,
  createTask,
  restoreItem,
  softDeleteFolder,
  updateFolder,
  wouldCreateFolderCycle,
} from "@/lib/storage/local-store";
import { notifySuccess } from "@/lib/storage/settings-store";
import { useLocalDb } from "@/lib/storage/use-local-db";
import {
  FOLDER_COLORS,
  FOLDER_ICON_OPTIONS,
  type FolderRecord,
} from "@/lib/storage/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProgressBar } from "@/components/shared/progress-bar";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

function FolderIcon({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  switch (name) {
    case "rocket":
      return <Rocket className={className} />;
    case "book-open":
      return <BookOpen className={className} />;
    case "lightbulb":
      return <Lightbulb className={className} />;
    case "briefcase":
      return <Briefcase className={className} />;
    case "user":
      return <User className={className} />;
    case "code":
      return <Code className={className} />;
    case "star":
      return <Star className={className} />;
    default:
      return <Folder className={className} />;
  }
}

export function WorkspaceView() {
  const db = useLocalDb();
  const activeFolders = useMemo(
    () => db.folders.filter((f) => !f.deleted_at),
    [db.folders]
  );

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FolderRecord | null>(null);
  const [formName, setFormName] = useState("");
  const [formParent, setFormParent] = useState<string>("");
  const [formIcon, setFormIcon] = useState<string>("folder");
  const [formColor, setFormColor] = useState<string>(FOLDER_COLORS[2]);
  const [deleteTarget, setDeleteTarget] = useState<FolderRecord | null>(null);

  const selectedFolder =
    activeFolders.find((f) => f.id === selectedId) ?? null;

  const matchingFolderIds = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null;
    return new Set(
      activeFolders
        .filter((f) => f.name.toLowerCase().includes(q))
        .map((f) => f.id)
    );
  }, [activeFolders, search]);

  const folderProjects = useMemo(
    () =>
      db.projects.filter(
        (p) => !p.deleted_at && (selectedId ? p.folder_id === selectedId : false)
      ),
    [db.projects, selectedId]
  );

  const folderTasks = useMemo(
    () =>
      db.tasks.filter(
        (t) => !t.deleted_at && (selectedId ? t.folder_id === selectedId : false)
      ),
    [db.tasks, selectedId]
  );

  const folderNotes = useMemo(
    () =>
      db.notes.filter(
        (n) => !n.deleted_at && (selectedId ? n.folder_id === selectedId : false)
      ),
    [db.notes, selectedId]
  );

  const subFolders = useMemo(
    () => activeFolders.filter((f) => f.parent_id === selectedId),
    [activeFolders, selectedId]
  );

  function countFolderItems(folderId: string) {
    return (
      db.projects.filter((p) => !p.deleted_at && p.folder_id === folderId).length +
      db.tasks.filter((t) => !t.deleted_at && t.folder_id === folderId).length +
      db.notes.filter((n) => !n.deleted_at && n.folder_id === folderId).length +
      db.inbox.filter((i) => !i.deleted_at && i.folder_id === folderId).length +
      db.subjects.filter((s) => !s.deleted_at && s.folder_id === folderId).length +
      db.calendar_events.filter((e) => !e.deleted_at && e.folder_id === folderId).length
    );
  }

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  function openCreate(parentId: string | null = null) {
    setEditing(null);
    setFormName("");
    setFormParent(parentId ?? "");
    setFormIcon("folder");
    setFormColor(FOLDER_COLORS[2]);
    setModalOpen(true);
  }

  function openEdit(folder: FolderRecord) {
    setEditing(folder);
    setFormName(folder.name);
    setFormParent(folder.parent_id ?? "");
    setFormIcon(folder.icon);
    setFormColor(folder.color);
    setModalOpen(true);
  }

  function handleSaveFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!formName.trim()) {
      toast.error("Please enter a folder name.");
      return;
    }

    if (editing) {
      const res = updateFolder(editing.id, {
        name: formName,
        parent_id: formParent || null,
        icon: formIcon,
        color: formColor,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Folder updated");
    } else {
      const created = createFolder({
        name: formName,
        parent_id: formParent || null,
        icon: formIcon,
        color: formColor,
      });
      if (created.parent_id) {
        setExpanded((prev) => ({ ...prev, [created.parent_id!]: true }));
      }
      setSelectedId(created.id);
      toast.success("Folder created");
    }
    setModalOpen(false);
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    softDeleteFolder(targetId);
    if (selectedId === targetId) setSelectedId(null);
    setDeleteTarget(null);
    notifySuccess("Folder moved to Trash", {
      action: {
        label: "Undo",
        onClick: () => restoreItem("folder", targetId),
      },
    });
  }

  function renderTree(parentId: string | null, depth = 0) {
    const children = activeFolders.filter((f) => f.parent_id === parentId);
    if (children.length === 0) return null;

    return children.map((folder) => {
      if (matchingFolderIds && !matchingFolderIds.has(folder.id)) return null;
      const hasChildren = activeFolders.some((f) => f.parent_id === folder.id);
      const isExpanded = Boolean(expanded[folder.id]);
      const isSelected = selectedId === folder.id;
      const itemCount = countFolderItems(folder.id);

      return (
        <div key={folder.id}>
          <div
            className={cn(
              "group flex items-center justify-between gap-1 rounded-md px-2 py-1.5 transition-colors",
              isSelected
                ? "bg-primary text-primary-foreground"
                : "text-foreground hover:bg-surface-muted"
            )}
            style={{ paddingLeft: `${Math.min(depth, 5) * 14 + 8}px` }}
          >
            <div className="flex min-w-0 flex-1 items-center gap-1">
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() =>
                    setExpanded((prev) => ({
                      ...prev,
                      [folder.id]: !prev[folder.id],
                    }))
                  }
                  aria-expanded={isExpanded}
                  aria-label={`${isExpanded ? "Collapse" : "Expand"} ${folder.name}`}
                  className="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
                >
                  {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </button>
              ) : (
                <span className="w-4 shrink-0" />
              )}
              <button
                type="button"
                onClick={() => setSelectedId(folder.id)}
                className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
              >
                <span
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded",
                    isSelected ? "bg-white/15" : "bg-surface-muted"
                  )}
                >
                  <FolderIcon
                    name={folder.icon}
                    className={cn(
                      "h-3 w-3",
                      isSelected ? "text-primary-foreground" : "text-foreground"
                    )}
                  />
                </span>
                <span className="truncate text-xs font-medium">{folder.name}</span>
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-0.5">
              {itemCount > 0 && (
                <span
                  className={cn(
                    "px-1 text-[10px] tabular-nums",
                    isSelected
                      ? "text-primary-foreground/75"
                      : "text-muted-foreground"
                  )}
                >
                  {itemCount}
                </span>
              )}
              <button
                type="button"
                onClick={() => openEdit(folder)}
                className={cn(
                  "hidden rounded p-1 group-hover:inline-flex group-focus-within:inline-flex cursor-pointer",
                  isSelected
                    ? "hover:bg-white/15"
                    : "text-muted-foreground hover:bg-surface hover:text-foreground"
                )}
                aria-label={`Edit ${folder.name}`}
              >
                <Pencil className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(folder)}
                className={cn(
                  "hidden rounded p-1 group-hover:inline-flex group-focus-within:inline-flex cursor-pointer",
                  isSelected
                    ? "hover:bg-white/15"
                    : "text-muted-foreground hover:bg-danger-soft hover:text-danger"
                )}
                aria-label={`Delete ${folder.name}`}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </div>
          {(isExpanded || matchingFolderIds) && renderTree(folder.id, depth + 1)}
        </div>
      );
    });
  }

  return (
    <div className="space-y-5">
      {/* Compact Subheader */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[13px] text-muted-foreground">
          Organize projects, tasks, and notes inside unlimited nested folders.
        </p>
        <div className="flex items-center gap-3">
          <span className="text-xs tabular-nums text-muted-foreground">
            <strong className="font-semibold text-foreground">
              {activeFolders.length}
            </strong>{" "}
            {activeFolders.length === 1 ? "folder" : "folders"}
          </span>
          <Button size="sm" variant="default" onClick={() => openCreate(null)}>
            <FolderPlus className="h-3.5 w-3.5" />
            New Folder
          </Button>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[272px_minmax(0,1fr)]">
        {/* Left Folder Tree Rail */}
        <aside className="h-fit rounded-lg border border-border bg-surface p-3.5 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search folders..."
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div className="space-y-0.5">
            {activeFolders.length === 0 ? (
              <p className="py-5 text-center text-xs text-muted-foreground">
                No folders yet
              </p>
            ) : matchingFolderIds ? (
              activeFolders
                .filter((f) => matchingFolderIds.has(f.id))
                .map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedId(f.id)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer",
                      selectedId === f.id
                        ? "bg-primary text-primary-foreground"
                        : "hover:bg-surface-muted"
                    )}
                  >
                    <FolderIcon name={f.icon} className="h-3.5 w-3.5" />
                    <span className="truncate">{f.name}</span>
                  </button>
                ))
            ) : (
              renderTree(null)
            )}
          </div>
        </aside>

        {/* Right Detail Panel */}
        <div className="min-w-0 space-y-4">
          {selectedFolder ? (
            <>
              {/* Folder Header Card */}
              <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-muted text-foreground">
                    <FolderIcon
                      name={selectedFolder.icon}
                      className="h-5 w-5"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate text-base font-semibold tracking-[-0.01em] text-foreground">
                        {selectedFolder.name}
                      </h2>
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-border"
                        style={{ backgroundColor: selectedFolder.color }}
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                      {subFolders.length} subfolder
                      {subFolders.length === 1 ? "" : "s"} ·{" "}
                      {folderProjects.length} project
                      {folderProjects.length === 1 ? "" : "s"} ·{" "}
                      {folderTasks.length} task
                      {folderTasks.length === 1 ? "" : "s"} ·{" "}
                      {folderNotes.length} note
                      {folderNotes.length === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openCreate(selectedFolder.id)}
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                    Subfolder
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      createTask({
                        title: `New task in ${selectedFolder.name}`,
                        folder_id: selectedFolder.id,
                      });
                      toast.success("Task added to folder");
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Task
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      createNote({
                        title: `Note — ${selectedFolder.name}`,
                        folder_id: selectedFolder.id,
                      });
                      toast.success("Note added to folder");
                    }}
                  >
                    <StickyNote className="h-3.5 w-3.5" />
                    Note
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => openEdit(selectedFolder)}
                    aria-label="Edit folder"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => setDeleteTarget(selectedFolder)}
                    aria-label="Delete folder"
                    className="text-muted-foreground hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {/* Subfolders */}
              {subFolders.length > 0 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {subFolders.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSelectedId(sub.id)}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3.5 text-left transition-colors hover:border-border-strong cursor-pointer"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-surface-muted text-foreground">
                          <FolderIcon name={sub.icon} className="h-3.5 w-3.5" />
                        </span>
                        <span className="truncate text-[13px] font-medium text-foreground">
                          {sub.name}
                        </span>
                      </span>
                      <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                        {countFolderItems(sub.id)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Linked Items Grid */}
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                {/* Projects */}
                <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-foreground">
                      Projects
                    </h3>
                    <Link
                      href="/projects"
                      className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                    >
                      All
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                  {folderProjects.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">
                      No projects in this folder.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {folderProjects.map((p) => {
                        const pct = calculateProjectProgress(p, db.tasks);
                        return (
                          <Link
                            key={p.id}
                            href={`/projects/${p.id}`}
                            className="block rounded-md border border-border p-2.5 transition-colors hover:border-border-strong"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="truncate font-medium text-foreground">
                                {p.name}
                              </span>
                              <span className="shrink-0 tabular-nums text-muted-foreground">
                                {pct}%
                              </span>
                            </div>
                            <ProgressBar value={pct} className="mt-1.5 h-1" />
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Tasks */}
                <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-foreground">
                      Tasks
                    </h3>
                    <Link
                      href="/tasks"
                      className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                    >
                      All
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                  {folderTasks.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">
                      No tasks in this folder.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {folderTasks.map((t) => (
                        <li
                          key={t.id}
                          className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-2 text-xs"
                        >
                          <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-foreground">
                            <CheckSquare className="h-3 w-3 shrink-0 text-muted-foreground" />
                            <span className="truncate">{t.title}</span>
                          </span>
                          <span className="shrink-0 text-[10.5px] capitalize text-muted-foreground">
                            {t.status.replaceAll("_", " ")}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Notes */}
                <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-foreground">
                      Notes
                    </h3>
                    <Link
                      href="/notes"
                      className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                    >
                      All
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                  {folderNotes.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">
                      No notes in this folder.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {folderNotes.map((n) => (
                        <li key={n.id}>
                          <Link
                            href={`/notes/${n.id}`}
                            className="flex items-center gap-1.5 rounded-md border border-border px-2.5 py-2 text-xs transition-colors hover:border-border-strong"
                          >
                            <StickyNote className="h-3 w-3 shrink-0 text-muted-foreground" />
                            <span className="truncate font-medium text-foreground">
                              {n.title || "Untitled note"}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </>
          ) : (
            <EmptyState
              icon={<FolderTree className="h-5 w-5" />}
              title={
                activeFolders.length === 0
                  ? "Create your first folder"
                  : "Select a folder"
              }
              description="Group related projects, tasks, and notes inside unlimited nested folders."
              action={
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => openCreate(null)}
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  New Folder
                </Button>
              }
            />
          )}
        </div>
      </div>

      {/* Create / Edit Folder Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <form
            onSubmit={handleSaveFolder}
            className="w-full max-w-md space-y-4 rounded-lg border border-border bg-surface-elevated p-5 shadow-[var(--shadow-popover)]"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">
                {editing ? "Edit Folder" : "New Folder"}
              </h3>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setModalOpen(false)}
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Name
              </label>
              <Input
                autoFocus
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g., Projects, Studies, Ideas"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Parent folder (optional)
              </label>
              <select
                value={formParent}
                onChange={(e) => setFormParent(e.target.value)}
                className="flex h-9 w-full rounded-md border border-border bg-surface px-3 text-xs text-foreground"
              >
                <option value="">None (top level)</option>
                {activeFolders
                  .filter(
                    (f) =>
                      !editing ||
                      !wouldCreateFolderCycle(activeFolders, editing.id, f.id)
                  )
                  .map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Icon
              </label>
              <div className="flex flex-wrap gap-1.5">
                {FOLDER_ICON_OPTIONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setFormIcon(ic)}
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-md border cursor-pointer transition-colors",
                      formIcon === ic
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-surface text-muted-foreground hover:text-foreground"
                    )}
                    aria-label={ic}
                  >
                    <FolderIcon name={ic} className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Marker color
              </label>
              <div className="flex flex-wrap gap-2">
                {FOLDER_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setFormColor(c)}
                    className={cn(
                      "h-6 w-6 rounded-full border-2 cursor-pointer transition-transform",
                      formColor === c
                        ? "border-foreground scale-110"
                        : "border-border"
                    )}
                    style={{ backgroundColor: c }}
                    aria-label={`Color ${c}`}
                  />
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="default">
                {editing ? "Save Changes" : "Create Folder"}
              </Button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.name ?? ""}"?`}
        description="This folder and any nested subfolders will move to Trash where you can restore them anytime."
        confirmLabel="Move to Trash"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
