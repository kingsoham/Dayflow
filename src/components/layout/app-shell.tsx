"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import {
  Search,
  Plus,
  Bell,
  Moon,
  Sun,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  LogOut,
  User,
} from "lucide-react";
import { cn, toLocalIsoDate } from "@/lib/utils";
import { useLocalDb } from "@/lib/storage/use-local-db";
import { getInitials, useUserProfile } from "@/lib/storage/profile-store";
import { useAppSettings } from "@/lib/storage/settings-store";
import { signOut } from "@/lib/auth-client";
import {
  CloudSyncProvider,
  clearAllUserLocalCaches,
} from "@/components/cloud-sync-provider";
import { BrandMark } from "@/components/shared/brand-mark";
import { Button } from "@/components/ui/button";
import {
  MAIN_NAV_ITEMS,
  NAV_GROUPS,
  SETTINGS_NAV_ITEM,
  TRASH_NAV_ITEM,
} from "./nav-items";
import { QuickCaptureModal, type QuickAddKind } from "./quick-capture-modal";
import { CommandPalette } from "./command-palette";

interface ShellActionsValue {
  openSearch: () => void;
  openQuickAdd: (kind?: QuickAddKind) => void;
}

const ShellActionsContext = createContext<ShellActionsValue>({
  openSearch: () => {},
  openQuickAdd: () => {},
});

export function useShellActions() {
  return useContext(ShellActionsContext);
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [captureKind, setCaptureKind] = useState<QuickAddKind>("task");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const localDb = useLocalDb();
  const profile = useUserProfile();
  const settings = useAppSettings();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setBellOpen(false);
        setUserMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const liveAlerts = (() => {
    const today = toLocalIsoDate(new Date(), profile.timezone);
    const overdue = localDb.tasks
      .filter((t) => !t.deleted_at && t.status !== "completed" && t.due_date && t.due_date < today)
      .map((t) => ({ id: `ov-${t.id}`, title: t.title, badge: "Overdue", href: "/tasks" }));

    const windowDays =
      settings.dueReminderWindow === "same_day"
        ? 0
        : settings.dueReminderWindow === "3d"
          ? 3
          : 1;
    const dueCutoffDate = new Date(`${today}T00:00:00`);
    dueCutoffDate.setDate(dueCutoffDate.getDate() + windowDays);
    const dueCutoffIso = toLocalIsoDate(dueCutoffDate);
    const dueSoon = localDb.tasks
      .filter(
        (t) =>
          !t.deleted_at &&
          t.status !== "completed" &&
          t.due_date &&
          t.due_date >= today &&
          t.due_date <= dueCutoffIso
      )
      .map((t) => ({
        id: `due-${t.id}`,
        title: t.title,
        badge: t.due_date === today ? "Due today" : "Due soon",
        href: "/tasks",
      }));

    const activeSubjectIds = new Set(
      localDb.subjects.filter((s) => !s.deleted_at).map((s) => s.id)
    );
    const activeChapterIds = new Set(
      localDb.chapters
        .filter((c) => !c.deleted_at && activeSubjectIds.has(c.subject_id))
        .map((c) => c.id)
    );
    const rev = localDb.study_topics
      .filter(
        (tp) =>
          !tp.deleted_at &&
          activeChapterIds.has(tp.chapter_id) &&
          tp.status === "revision_pending"
      )
      .map((tp) => ({ id: `rev-${tp.id}`, title: tp.title, badge: "Revision", href: "/studies" }));
    return [...overdue, ...dueSoon, ...rev].slice(0, 6);
  })();

  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const isDashboard = pathname === "/dashboard";

  function openQuickAdd(kind: QuickAddKind = "task") {
    setCaptureKind(kind);
    setCaptureOpen(true);
  }

  const currentNav = MAIN_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  const pageTitle =
    pathname === "/trash"
      ? "Trash"
      : pathname === "/profile"
        ? "Profile"
        : currentNav?.label ?? "DAYFLOW";

  async function handleSignOut() {
    setUserMenuOpen(false);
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

  const mobilePrimary = NAV_GROUPS.flatMap((g) => g.items).filter(
    (item) => item.mobilePrimary
  );

  return (
    <ShellActionsContext.Provider
      value={{
        openSearch: () => setPaletteOpen(true),
        openQuickAdd,
      }}
    >
      <CloudSyncProvider />
      <div className="flex min-h-screen bg-background text-foreground">
        {/* Compact Collapsible Desktop Sidebar */}
        <aside
          className={cn(
            "hidden md:flex md:flex-col md:shrink-0 md:sticky md:top-0 md:h-screen border-r border-border bg-sidebar transition-[width] duration-200",
            collapsed ? "md:w-[60px]" : "md:w-[224px]"
          )}
        >
          {/* Logo Header */}
          <div
            className={cn(
              "flex h-14 shrink-0 items-center",
              collapsed ? "justify-center px-2" : "justify-between px-4"
            )}
          >
            <Link href="/dashboard" aria-label="DAYFLOW Home">
              <BrandMark collapsed={collapsed} />
            </Link>
            {!collapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground cursor-pointer"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Grouped Navigation */}
          <nav
            className="flex-1 space-y-5 overflow-y-auto px-2.5 py-2"
            aria-label="Main navigation"
          >
            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="space-y-0.5">
                {!collapsed && (
                  <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/75">
                    {group.label}
                  </p>
                )}
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "group flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors duration-150",
                        active
                          ? "bg-surface-muted font-medium text-foreground"
                          : "font-normal text-muted-foreground hover:bg-surface-muted/60 hover:text-foreground",
                        collapsed && "justify-center px-2 py-2"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-colors",
                          active
                            ? "text-foreground"
                            : "text-muted-foreground group-hover:text-foreground"
                        )}
                        strokeWidth={1.65}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Bottom Utility & Profile */}
          <div className="shrink-0 space-y-0.5 border-t border-border px-2.5 py-2.5">
            {collapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                className="flex w-full items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-surface-muted hover:text-foreground cursor-pointer"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}

            <Link
              href={TRASH_NAV_ITEM.href}
              title={collapsed ? TRASH_NAV_ITEM.label : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors",
                pathname === TRASH_NAV_ITEM.href
                  ? "bg-surface-muted font-medium text-foreground"
                  : "text-muted-foreground hover:bg-surface-muted/60 hover:text-foreground",
                collapsed && "justify-center px-2 py-2"
              )}
            >
              <TRASH_NAV_ITEM.icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              {!collapsed && <span>{TRASH_NAV_ITEM.label}</span>}
            </Link>

            <Link
              href={SETTINGS_NAV_ITEM.href}
              title={collapsed ? SETTINGS_NAV_ITEM.label : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors",
                pathname === SETTINGS_NAV_ITEM.href
                  ? "bg-surface-muted font-medium text-foreground"
                  : "text-muted-foreground hover:bg-surface-muted/60 hover:text-foreground",
                collapsed && "justify-center px-2 py-2"
              )}
            >
              <SETTINGS_NAV_ITEM.icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              {!collapsed && <span>{SETTINGS_NAV_ITEM.label}</span>}
            </Link>

            <div className="relative pt-1">
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-surface-muted/70 cursor-pointer",
                  collapsed && "justify-center px-0"
                )}
                aria-label="User profile menu"
              >
                {profile.avatarDataUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={profile.avatarDataUrl}
                    alt={profile.displayName}
                    className="h-7 w-7 shrink-0 rounded-full border border-border object-cover"
                  />
                ) : (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                    {getInitials(profile.displayName)}
                  </span>
                )}
                {!collapsed && (
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-[12.5px] font-medium text-foreground">
                      {profile.displayName}
                    </span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {profile.role}
                    </span>
                  </span>
                )}
              </button>

              {userMenuOpen && (
                <div
                  className={cn(
                    "absolute bottom-12 z-40 w-48 rounded-lg border border-border bg-surface-elevated p-1 shadow-[var(--shadow-popover)]",
                    collapsed ? "left-14" : "left-0"
                  )}
                  role="menu"
                >
                  <Link
                    href="/profile"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
                    role="menuitem"
                  >
                    <User className="h-3.5 w-3.5 text-accent" />
                    View Profile
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setTheme(resolvedTheme === "dark" ? "light" : "dark");
                      setUserMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-surface-muted cursor-pointer"
                    role="menuitem"
                  >
                    {mounted && resolvedTheme === "dark" ? (
                      <Sun className="h-3.5 w-3.5 text-muted-foreground" />
                    ) : (
                      <Moon className="h-3.5 w-3.5 text-muted-foreground" />
                    )}
                    Toggle {mounted && resolvedTheme === "dark" ? "Light" : "Dark"} Mode
                  </button>
                  <Link
                    href="/settings"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
                    role="menuitem"
                  >
                    <SETTINGS_NAV_ITEM.icon className="h-3.5 w-3.5 text-muted-foreground" />
                    Settings
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-danger hover:bg-danger-soft cursor-pointer"
                    role="menuitem"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Inner Pages Slim Topbar (Dashboard renders its own integrated header) */}
          {!isDashboard && (
            <header className="sticky top-0 z-30 flex h-13 items-center justify-between gap-3 border-b border-border bg-background px-4 md:px-7">
              <div className="flex min-w-0 items-center gap-2.5">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="md:hidden"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open navigation menu"
                >
                  <Menu className="h-4 w-4" />
                </Button>
                <h1 className="truncate text-sm font-semibold tracking-tight text-foreground">
                  {pageTitle}
                </h1>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  className="hidden sm:flex h-8 w-48 items-center justify-between rounded-lg border border-border bg-surface px-2.5 text-xs text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Search className="h-3.5 w-3.5" />
                    <span>Search...</span>
                  </span>
                </button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="sm:hidden"
                  onClick={() => setPaletteOpen(true)}
                  aria-label="Search"
                >
                  <Search className="h-4 w-4" />
                </Button>
                <div className="relative">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Notifications"
                    onClick={() => {
                      setUserMenuOpen(false);
                      setBellOpen((prev) => !prev);
                    }}
                    className="relative"
                  >
                    <Bell className="h-4 w-4 text-muted-foreground" />
                    {settings.showOverdueDot && liveAlerts.length > 0 && (
                      <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-danger" />
                    )}
                  </Button>
                  {bellOpen && (
                    <div className="absolute right-0 z-40 mt-2 w-72 rounded-lg border border-border bg-surface-elevated p-1.5 shadow-[var(--shadow-popover)]">
                      <p className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Notifications
                      </p>
                      {liveAlerts.length === 0 ? (
                        <p className="px-2 py-4 text-center text-xs text-muted-foreground">
                          You&apos;re all caught up.
                        </p>
                      ) : (
                        <div className="space-y-0.5">
                          {liveAlerts.map((a) => (
                            <Link
                              key={a.id}
                              href={a.href}
                              onClick={() => setBellOpen(false)}
                              className="flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-xs hover:bg-surface-muted"
                            >
                              <span className="truncate font-medium text-foreground">{a.title}</span>
                              <span className={a.badge === "Overdue" ? "text-[10px] font-medium text-danger" : "text-[10px] font-medium text-warning"}>
                                {a.badge}
                              </span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Toggle color theme"
                  onClick={() =>
                    setTheme(resolvedTheme === "dark" ? "light" : "dark")
                  }
                >
                  {mounted && resolvedTheme === "dark" ? (
                    <Sun className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Moon className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => openQuickAdd("task")}
                  className="ml-1 gap-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Add</span>
                </Button>
              </div>
            </header>
          )}

          {/* Mobile Menu Trigger Bar on Dashboard */}
          {isDashboard && (
            <div className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-border bg-background px-4 md:hidden">
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open navigation menu"
                >
                  <Menu className="h-4 w-4" />
                </Button>
                <span className="text-sm font-semibold tracking-tight text-foreground">
                  DAYFLOW
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setPaletteOpen(true)}
                  aria-label="Search"
                >
                  <Search className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() =>
                    setTheme(resolvedTheme === "dark" ? "light" : "dark")
                  }
                  aria-label="Toggle theme"
                >
                  {mounted && resolvedTheme === "dark" ? (
                    <Sun className="h-4 w-4" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* Main Page Container */}
          <main className="flex-1 px-4 py-6 pb-24 md:px-8 md:py-7 md:pb-8">
            <div className="mx-auto w-full max-w-[1160px]">{children}</div>
          </main>

          {/* Accessible Legal Footer */}
          <footer className="border-t border-border/60 px-4 py-4 pb-20 md:px-8 md:pb-4">
            <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span>OMG India · Bank Colony, Ahmedpur, Dist. Latur, 413515, India</span>
              <div className="flex flex-wrap items-center gap-4">
                <Link href="/about" className="hover:text-foreground">
                  About
                </Link>
                <Link href="/contact" className="hover:text-foreground">
                  Contact
                </Link>
                <Link href="/privacy" className="hover:text-foreground">
                  Privacy Policy
                </Link>
                <Link href="/terms" className="hover:text-foreground">
                  Terms &amp; Conditions
                </Link>
              </div>
            </div>
          </footer>
        </div>

        {/* Mobile Bottom Navigation */}
        <nav
          className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-border bg-sidebar px-2 md:hidden"
          aria-label="Mobile navigation"
        >
          {mobilePrimary.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-lg px-3 py-1 text-[10px] font-medium",
                  active ? "text-foreground" : "text-muted-foreground"
                )}
              >
                <Icon className={cn("h-5 w-5", active && "text-accent")} />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => openQuickAdd("task")}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[var(--shadow-popover)] cursor-pointer"
            aria-label="Quick Add"
          >
            <Plus className="h-5 w-5" />
          </button>

          {mobilePrimary.slice(2, 3).map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-lg px-3 py-1 text-[10px] font-medium",
                  active ? "text-foreground" : "text-muted-foreground"
                )}
              >
                <Icon className={cn("h-5 w-5", active && "text-accent")} />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center gap-1 rounded-lg px-3 py-1 text-[10px] font-medium text-muted-foreground cursor-pointer"
          >
            <Menu className="h-5 w-5" />
            <span>More</span>
          </button>
        </nav>

        {/* Mobile Slide-Over Drawer */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/40 md:hidden"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileMenuOpen(false);
            }}
          >
            <aside className="flex h-full w-72 flex-col border-r border-border bg-surface p-3 shadow-[var(--shadow-popover)]">
              <div className="mb-3 flex items-center justify-between px-1">
                <BrandMark />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <nav className="flex-1 space-y-4 overflow-y-auto px-1">
                {NAV_GROUPS.map((group) => (
                  <div key={group.label} className="space-y-0.5">
                    <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {group.label}
                    </p>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active =
                        pathname === item.href ||
                        pathname.startsWith(`${item.href}/`);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileMenuOpen(false)}
                          className={cn(
                            "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium",
                            active
                              ? "bg-surface-muted text-foreground"
                              : "text-muted-foreground hover:bg-surface-muted/60 hover:text-foreground"
                          )}
                        >
                          <Icon className={cn("h-4 w-4", active && "text-accent")} />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                ))}
                <div className="space-y-0.5 border-t border-border pt-3">
                  <Link
                    href="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                  >
                    <User className="h-4 w-4" />
                    <span>Profile</span>
                  </Link>
                  {[TRASH_NAV_ITEM, SETTINGS_NAV_ITEM].map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                    >
                      <item.icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </Link>
                  ))}
                </div>
              </nav>
            </aside>
          </div>
        )}

        {captureOpen && (
          <QuickCaptureModal
            key={captureKind}
            open={captureOpen}
            defaultKind={captureKind}
            onClose={() => setCaptureOpen(false)}
          />
        )}
        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          onOpenCapture={() => openQuickAdd("inbox")}
        />
      </div>
    </ShellActionsContext.Provider>
  );
}
