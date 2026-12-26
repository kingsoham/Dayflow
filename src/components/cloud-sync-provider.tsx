"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useSession } from "@/lib/auth-client";
import { readDb, writeDb } from "@/lib/storage/local-store";
import {
  MAX_USER_STORAGE_BYTES,
  calculateUtf8Bytes,
  formatBytes,
} from "@/lib/storage/quota";
import {
  PROFILE_UPDATED_EVENT,
  readProfile,
  saveProfile,
  type UserProfile,
} from "@/lib/storage/profile-store";
import {
  SETTINGS_UPDATED_EVENT,
  readAppSettings,
  saveAppSettings,
  type AppSettings,
} from "@/lib/storage/settings-store";
import type { LocalDatabase } from "@/lib/storage/types";

const LOCAL_DB_EVENT = "dayflow:local-db-updated";

function hasAnyWorkspaceData(db: LocalDatabase): boolean {
  return (
    db.folders.length > 0 ||
    db.tasks.length > 0 ||
    db.inbox.length > 0 ||
    db.notes.length > 0 ||
    db.projects.length > 0 ||
    db.subjects.length > 0 ||
    db.calendar_events.length > 0 ||
    db.goals.length > 0 ||
    db.habits.length > 0
  );
}

/**
 * Syncs local workspace state, profile, and preferences with Neon PostgreSQL
 * whenever a user is signed in via Better Auth.
 */
export function CloudSyncProvider() {
  const { data: session } = useSession();
  const userId = session?.user?.id ?? null;
  const hydratingRef = useRef(false);
  const readyRef = useRef(false);
  const wsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const profileTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!userId) {
      readyRef.current = false;
      return;
    }

    let cancelled = false;

    async function hydrate() {
      hydratingRef.current = true;
      try {
        const [wsRes, profRes] = await Promise.all([
          fetch("/api/workspace"),
          fetch("/api/profile"),
        ]);
        if (cancelled) return;

        if (wsRes.ok) {
          const json = (await wsRes.json()) as { workspace?: LocalDatabase };
          if (json.workspace && hasAnyWorkspaceData(json.workspace)) {
            writeDb(json.workspace);
          } else {
            // Seed newly created cloud account from any existing local workspace data once.
            const local = readDb();
            if (hasAnyWorkspaceData(local)) {
              await fetch("/api/workspace", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(local),
              });
            }
          }
        }

        if (profRes.ok) {
          const json = (await profRes.json()) as {
            profile?: Partial<UserProfile>;
            settings?: Partial<AppSettings> | null;
          };
          if (json.profile) saveProfile(json.profile);
          if (json.settings) saveAppSettings(json.settings);
        }
      } catch {
        // Offline or transient network failure — local cache stays responsive.
      } finally {
        hydratingRef.current = false;
        readyRef.current = true;
      }
    }

    void hydrate();

    const onWorkspaceChange = () => {
      if (hydratingRef.current || !readyRef.current) return;
      if (wsTimerRef.current) clearTimeout(wsTimerRef.current);
      wsTimerRef.current = setTimeout(async () => {
        const snapshot = readDb();
        const bytes = calculateUtf8Bytes(snapshot);
        if (bytes > MAX_USER_STORAGE_BYTES) {
          toast.error(
            `Storage limit reached (${formatBytes(bytes)} / ${formatBytes(MAX_USER_STORAGE_BYTES)}). Delete older items to sync.`
          );
          return;
        }
        const res = await fetch("/api/workspace", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(snapshot),
        });
        if (res.status === 413) {
          const data = (await res.json().catch(() => null)) as { error?: string } | null;
          toast.error(
            data?.error ??
              `Storage limit reached (max ${formatBytes(MAX_USER_STORAGE_BYTES)} per account).`
          );
        }
      }, 750);
    };

    const onProfileOrSettingsChange = () => {
      if (hydratingRef.current || !readyRef.current) return;
      if (profileTimerRef.current) clearTimeout(profileTimerRef.current);
      profileTimerRef.current = setTimeout(async () => {
        const payload = {
          profile: readProfile(),
          settings: readAppSettings(),
        };
        const bytes = calculateUtf8Bytes(payload);
        if (bytes > MAX_USER_STORAGE_BYTES) {
          toast.error(
            `Storage limit reached (${formatBytes(bytes)} / ${formatBytes(MAX_USER_STORAGE_BYTES)}).`
          );
          return;
        }
        const res = await fetch("/api/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.status === 413) {
          const data = (await res.json().catch(() => null)) as { error?: string } | null;
          toast.error(
            data?.error ??
              `Storage limit reached (max ${formatBytes(MAX_USER_STORAGE_BYTES)} per account).`
          );
        }
      }, 600);
    };

    window.addEventListener(LOCAL_DB_EVENT, onWorkspaceChange);
    window.addEventListener(PROFILE_UPDATED_EVENT, onProfileOrSettingsChange);
    window.addEventListener(SETTINGS_UPDATED_EVENT, onProfileOrSettingsChange);

    return () => {
      cancelled = true;
      readyRef.current = false;
      if (wsTimerRef.current) clearTimeout(wsTimerRef.current);
      if (profileTimerRef.current) clearTimeout(profileTimerRef.current);
      window.removeEventListener(LOCAL_DB_EVENT, onWorkspaceChange);
      window.removeEventListener(PROFILE_UPDATED_EVENT, onProfileOrSettingsChange);
      window.removeEventListener(SETTINGS_UPDATED_EVENT, onProfileOrSettingsChange);
    };
  }, [userId]);

  return null;
}
