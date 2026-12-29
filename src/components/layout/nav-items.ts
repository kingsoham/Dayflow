import {
  LayoutDashboard,
  Inbox,
  CheckSquare,
  FolderTree,
  Rocket,
  Trophy,
  BookOpen,
  StickyNote,
  Calendar,
  BarChart3,
  Target,
  Settings,
  Trash2,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  mobilePrimary?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Main",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, mobilePrimary: true },
      { label: "Inbox", href: "/inbox", icon: Inbox },
      { label: "My Tasks", href: "/tasks", icon: CheckSquare, mobilePrimary: true },
      { label: "Calendar", href: "/calendar", icon: Calendar },
    ],
  },
  {
    label: "Workspace",
    items: [
      { label: "Projects", href: "/projects", icon: Rocket },
      { label: "Hackathons", href: "/hackathons", icon: Trophy },
      { label: "Studies", href: "/studies", icon: BookOpen },
      { label: "Notes", href: "/notes", icon: StickyNote, mobilePrimary: true },
      { label: "Folders", href: "/workspace", icon: FolderTree },
    ],
  },
  {
    label: "Insights",
    items: [
      { label: "Analytics", href: "/analytics", icon: BarChart3 },
      { label: "Goals & Habits", href: "/goals", icon: Target },
    ],
  },
];

export const MAIN_NAV_ITEMS: NavItem[] = [
  ...NAV_GROUPS.flatMap((g) => g.items),
  { label: "Settings", href: "/settings", icon: Settings },
];

export const SETTINGS_NAV_ITEM: NavItem = {
  label: "Settings",
  href: "/settings",
  icon: Settings,
};

export const TRASH_NAV_ITEM: NavItem = {
  label: "Trash",
  href: "/trash",
  icon: Trash2,
};
