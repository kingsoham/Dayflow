"use client";

import { useSyncExternalStore } from "react";

export type UserRole =
  | "Student"
  | "College Student"
  | "Developer"
  | "Freelancer"
  | "Entrepreneur"
  | "Professional"
  | "Creator";

export interface UserProfile {
  displayName: string;
  username: string;
  email: string;
  role: UserRole;
  bio: string;
  location: string;
  website: string;
  github: string;
  linkedin: string;
  avatarDataUrl: string | null;
  timezone: string;
  dailyTaskGoal: number;
  defaultLanding: "/dashboard" | "/tasks" | "/notes" | "/calendar";
  joinedAt: string;
  updatedAt: string;
}

const PROFILE_KEY = "dayflow_user_profile_v1";
export const PROFILE_UPDATED_EVENT = "dayflow:profile-updated";

export const DEFAULT_PROFILE: UserProfile = {
  displayName: "Personal User",
  username: "",
  email: "",
  role: "Developer",
  bio: "",
  location: "",
  website: "",
  github: "",
  linkedin: "",
  avatarDataUrl: null,
  timezone: "UTC",
  dailyTaskGoal: 4,
  defaultLanding: "/dashboard",
  joinedAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

export function readProfile(): UserProfile {
  if (typeof window === "undefined") return DEFAULT_PROFILE;
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) {
      const detectedTz =
        Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      return {
        ...DEFAULT_PROFILE,
        timezone: detectedTz,
      };
    }
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveProfile(
  patch: Partial<Omit<UserProfile, "joinedAt">>
): UserProfile {
  const current = readProfile();
  const next: UserProfile = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(PROFILE_UPDATED_EVENT));
    } catch {
      // Ignore storage quota errors cleanly.
    }
  }
  return next;
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getFirstName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed || trimmed === "Personal User") return "";
  return trimmed.split(/\s+/)[0] ?? "";
}

let cachedProfileRaw: string | null = null;
let cachedProfile: UserProfile = DEFAULT_PROFILE;

function getClientProfileSnapshot(): UserProfile {
  if (typeof window === "undefined") return DEFAULT_PROFILE;
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (raw === cachedProfileRaw) return cachedProfile;
    cachedProfileRaw = raw;
    cachedProfile = readProfile();
    return cachedProfile;
  } catch {
    return DEFAULT_PROFILE;
  }
}

function subscribeProfile(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onUpdate = () => {
    cachedProfileRaw = null;
    callback();
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === PROFILE_KEY) {
      cachedProfileRaw = null;
      callback();
    }
  };
  window.addEventListener(PROFILE_UPDATED_EVENT, onUpdate);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(PROFILE_UPDATED_EVENT, onUpdate);
    window.removeEventListener("storage", onStorage);
  };
}

export function useUserProfile(): UserProfile {
  return useSyncExternalStore(
    subscribeProfile,
    getClientProfileSnapshot,
    () => DEFAULT_PROFILE
  );
}
