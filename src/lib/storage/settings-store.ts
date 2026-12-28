"use client";

import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import type { Priority } from "@/types/dayflow";

export type WeekStart = "sunday" | "monday";
export type TimeFormat = "12h" | "24h";
export type DefaultTaskView = "list" | "kanban";
export type ReminderWindow = "same_day" | "1d" | "3d";

export interface AppSettings {
  weekStartsOn: WeekStart;
  timeFormat: TimeFormat;
  defaultTaskPriority: Priority;
  defaultTaskView: DefaultTaskView;
  dueReminderWindow: ReminderWindow;
  showOverdueDot: boolean;
  completionToasts: boolean;
  updatedAt: string;
}

const SETTINGS_KEY = "dayflow_app_settings_v1";
export const SETTINGS_UPDATED_EVENT = "dayflow:settings-updated";

export const DEFAULT_APP_SETTINGS: AppSettings = {
  weekStartsOn: "sunday",
  timeFormat: "12h",
  defaultTaskPriority: "medium",
  defaultTaskView: "list",
  dueReminderWindow: "1d",
  showOverdueDot: true,
  completionToasts: true,
  updatedAt: "2026-01-01T00:00:00.000Z",
};

export function readAppSettings(): AppSettings {
  if (typeof window === "undefined") return DEFAULT_APP_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_APP_SETTINGS,
      ...parsed,
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function saveAppSettings(
  patch: Partial<Omit<AppSettings, "updatedAt">>
): AppSettings {
  const current = readAppSettings();
  const next: AppSettings = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      cachedRaw = UNINITIALIZED;
      window.dispatchEvent(new CustomEvent(SETTINGS_UPDATED_EVENT));
    } catch {
      toast.error("Browser storage is full. Could not save settings locally.", {
        id: "dayflow-local-quota-error",
      });
      return current;
    }
  }
  return next;
}

/**
 * Replaces local settings cache with server settings (or defaults if null).
 */
export function applyRemoteSettings(
  remote: Partial<AppSettings> | null
): AppSettings {
  const next: AppSettings = {
    ...DEFAULT_APP_SETTINGS,
    ...(remote ?? {}),
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      cachedRaw = UNINITIALIZED;
      window.dispatchEvent(new CustomEvent(SETTINGS_UPDATED_EVENT));
    } catch {
      // Ignore storage errors cleanly.
    }
  }
  return next;
}

export function clearSettingsCache(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SETTINGS_KEY);
    cachedRaw = UNINITIALIZED;
    window.dispatchEvent(new CustomEvent(SETTINGS_UPDATED_EVENT));
  } catch {
    // Ignore storage errors cleanly.
  }
}

/**
 * Shows a success toast unless the user disabled completion/action toasts in Settings.
 */
export function notifySuccess(
  message: string,
  options?: Parameters<typeof toast.success>[1]
): void {
  if (typeof window !== "undefined" && !readAppSettings().completionToasts) {
    return;
  }
  toast.success(message, options);
}

const UNINITIALIZED = Symbol("uninitialized");
let cachedRaw: string | null | typeof UNINITIALIZED = UNINITIALIZED;
let cachedSettings: AppSettings = DEFAULT_APP_SETTINGS;

function getSnapshot(): AppSettings {
  if (typeof window === "undefined") return DEFAULT_APP_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (raw === cachedRaw) return cachedSettings;
    cachedRaw = raw;
    cachedSettings = readAppSettings();
    return cachedSettings;
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

function subscribe(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onUpdate = () => {
    cachedRaw = UNINITIALIZED;
    callback();
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === SETTINGS_KEY) {
      cachedRaw = UNINITIALIZED;
      callback();
    }
  };
  window.addEventListener(SETTINGS_UPDATED_EVENT, onUpdate);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(SETTINGS_UPDATED_EVENT, onUpdate);
    window.removeEventListener("storage", onStorage);
  };
}

export function useAppSettings(): AppSettings {
  return useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => DEFAULT_APP_SETTINGS
  );
}
