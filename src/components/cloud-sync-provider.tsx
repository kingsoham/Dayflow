"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useSession } from "@/lib/auth-client";
import {
  STORE_UPDATED_EVENT,
  readDb,
  writeDb,
} from "@/lib/storage/local-store";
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
import {
  hasAnyWorkspaceData,
  shouldUseKeepalive,
} from "@/lib/storage/sync-helpers";
import type { LocalDatabase } from "@/lib/storage/types";

const SYNC_DEBOUNCE_MS = 250;
const SYNC_ERROR_TOAST_ID = "dayflow-cloud-sync-error";

/**
 * Syncs local workspace state, profile, and preferences with Neon PostgreSQL
 * whenever a user is signed in via Better Auth.
 */
export function CloudSyncProvider() {
  const { data: session } = useSession();
  const userId = session?.user?.id ?? null;

  const applyingRemoteRef = useRef(false);
  const readyRef = useRef(false);
  const dirtyWorkspaceRef = useRef(false);
  const dirtyProfileRef = useRef(false);
  const wsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const profileTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!userId) {
      readyRef.current = false;
      dirtyWorkspaceRef.current = false;
      dirtyProfileRef.current = false;
      return;
    }

    let cancelled = false;

    const flushWorkspace = async (useKeepalive: boolean) => {
      if (wsTimerRef.current) {
        clearTimeout(wsTimerRef.current);
        wsTimerRef.current = null;
      }
      if (!dirtyWorkspaceRef.current) return;

      const snapshot = readDb();
      const body = JSON.stringify(snapshot);
      const bytes = calculateUtf8Bytes(body);
      if (bytes > MAX_USER_STORAGE_BYTES) {
        toast.error(
          `Storage limit reached (${formatBytes(bytes)} / ${formatBytes(MAX_USER_STORAGE_BYTES)}). Delete older items to sync.`,
          { id: SYNC_ERROR_TOAST_ID }
        );
        return;
      }

      dirtyWorkspaceRef.current = false;
      try {
        const res = await fetch("/api/workspace", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body,
          keepalive: useKeepalive && shouldUseKeepalive(bytes),
        });
        if (!res.ok) {
          dirtyWorkspaceRef.current = true;
          if (!useKeepalive) {
            if (res.status === 413) {
              const data = (await res.json().catch(() => null)) as {
                error?: string;
              } | null;
              toast.error(
                data?.error ??
                  `Storage limit reached (max ${formatBytes(MAX_USER_STORAGE_BYTES)} per account).`,
                { id: SYNC_ERROR_TOAST_ID }
              );
            } else {
              toast.error(
                "Could not sync your latest changes. They are saved in this browser for now.",
                { id: SYNC_ERROR_TOAST_ID }
              );
            }
          }
        }
      } catch {
        dirtyWorkspaceRef.current = true;
        if (!useKeepalive) {
          toast.error(
            "Network issue while syncing changes. They are saved in this browser for now.",
            { id: SYNC_ERROR_TOAST_ID }
          );
        }
      }
    };

    const flushProfile = async (useKeepalive: boolean) => {
      if (profileTimerRef.current) {
        clearTimeout(profileTimerRef.current);
        profileTimerRef.current = null;
      }
      if (!dirtyProfileRef.current) return;

      const payload = {
        profile: readProfile(),
        settings: readAppSettings(),
      };
      const body = JSON.stringify(payload);
      const bytes = calculateUtf8Bytes(body);
      if (bytes > MAX_USER_STORAGE_BYTES) {
        toast.error(
          `Storage limit reached (${formatBytes(bytes)} / ${formatBytes(MAX_USER_STORAGE_BYTES)}).`,
          { id: SYNC_ERROR_TOAST_ID }
        );
        return;
      }

      dirtyProfileRef.current = false;
      try {
        const res = await fetch("/api/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body,
          keepalive: useKeepalive && shouldUseKeepalive(bytes),
        });
        if (!res.ok) {
          dirtyProfileRef.current = true;
          if (!useKeepalive) {
            if (res.status === 413) {
              const data = (await res.json().catch(() => null)) as {
                error?: string;
              } | null;
              toast.error(
                data?.error ??
                  `Storage limit reached (max ${formatBytes(MAX_USER_STORAGE_BYTES)} per account).`,
                { id: SYNC_ERROR_TOAST_ID }
              );
            } else {
              toast.error(
                "Could not sync profile or settings. Changes are saved in this browser for now.",
                { id: SYNC_ERROR_TOAST_ID }
              );
            }
          }
        }
      } catch {
        dirtyProfileRef.current = true;
        if (!useKeepalive) {
          toast.error(
            "Network issue while syncing profile or settings.",
            { id: SYNC_ERROR_TOAST_ID }
          );
        }
      }
    };

    async function hydrate() {
      try {
        const [wsRes, profRes] = await Promise.all([
          fetch("/api/workspace", { cache: "no-store" }),
          fetch("/api/profile", { cache: "no-store" }),
        ]);
        if (cancelled) return;

        if (wsRes.ok) {
          const json = (await wsRes.json()) as { workspace?: LocalDatabase };
          // Only apply server state if the user hasn't made newer local edits while loading.
          if (!dirtyWorkspaceRef.current) {
            if (json.workspace && hasAnyWorkspaceData(json.workspace)) {
              applyingRemoteRef.current = true;
              try {
                writeDb(json.workspace);
              } finally {
                applyingRemoteRef.current = false;
              }
            } else if (hasAnyWorkspaceData(readDb())) {
              // Seed newly created cloud account from any existing local workspace data once.
              dirtyWorkspaceRef.current = true;
            }
          }
        }

        if (profRes.ok) {
          const json = (await profRes.json()) as {
            profile?: Partial<UserProfile>;
            settings?: Partial<AppSettings> | null;
          };
          if (!dirtyProfileRef.current) {
            applyingRemoteRef.current = true;
            try {
              if (json.profile) saveProfile(json.profile);
              if (json.settings) saveAppSettings(json.settings);
            } finally {
              applyingRemoteRef.current = false;
            }
          }
        }
      } catch {
        // Offline or transient network failure — local cache stays responsive.
      } finally {
        if (!cancelled) {
          readyRef.current = true;
          if (dirtyWorkspaceRef.current) void flushWorkspace(false);
          if (dirtyProfileRef.current) void flushProfile(false);
        }
      }
    }

    const onWorkspaceChange = () => {
      if (applyingRemoteRef.current) return;
      dirtyWorkspaceRef.current = true;
      if (!readyRef.current) return;
      if (wsTimerRef.current) clearTimeout(wsTimerRef.current);
      wsTimerRef.current = setTimeout(() => {
        void flushWorkspace(false);
      }, SYNC_DEBOUNCE_MS);
    };

    const onProfileOrSettingsChange = () => {
      if (applyingRemoteRef.current) return;
      dirtyProfileRef.current = true;
      if (!readyRef.current) return;
      if (profileTimerRef.current) clearTimeout(profileTimerRef.current);
      profileTimerRef.current = setTimeout(() => {
        void flushProfile(false);
      }, SYNC_DEBOUNCE_MS);
    };

    const flushPendingOnUnload = () => {
      if (!readyRef.current) return;
      if (dirtyWorkspaceRef.current) void flushWorkspace(true);
      if (dirtyProfileRef.current) void flushProfile(true);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushPendingOnUnload();
      }
    };

    window.addEventListener(STORE_UPDATED_EVENT, onWorkspaceChange);
    window.addEventListener(PROFILE_UPDATED_EVENT, onProfileOrSettingsChange);
    window.addEventListener(SETTINGS_UPDATED_EVENT, onProfileOrSettingsChange);
    window.addEventListener("pagehide", flushPendingOnUnload);
    document.addEventListener("visibilitychange", onVisibilityChange);

    void hydrate();

    return () => {
      cancelled = true;
      readyRef.current = false;
      if (wsTimerRef.current) clearTimeout(wsTimerRef.current);
      if (profileTimerRef.current) clearTimeout(profileTimerRef.current);
      window.removeEventListener(STORE_UPDATED_EVENT, onWorkspaceChange);
      window.removeEventListener(PROFILE_UPDATED_EVENT, onProfileOrSettingsChange);
      window.removeEventListener(SETTINGS_UPDATED_EVENT, onProfileOrSettingsChange);
      window.removeEventListener("pagehide", flushPendingOnUnload);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [userId]);

  return null;
}
