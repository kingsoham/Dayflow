"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useSession } from "@/lib/auth-client";
import {
  EMPTY_LOCAL_DB,
  STORE_UPDATED_EVENT,
  clearLocalDbCache,
  readDb,
  readDbOwner,
  setDbOwner,
  writeDb,
} from "@/lib/storage/local-store";
import {
  MAX_USER_STORAGE_BYTES,
  calculateUtf8Bytes,
  formatBytes,
} from "@/lib/storage/quota";
import {
  PROFILE_UPDATED_EVENT,
  applyRemoteProfile,
  clearProfileCache,
  readProfile,
  type UserProfile,
} from "@/lib/storage/profile-store";
import {
  SETTINGS_UPDATED_EVENT,
  applyRemoteSettings,
  clearSettingsCache,
  readAppSettings,
  type AppSettings,
} from "@/lib/storage/settings-store";
import {
  hasAnyWorkspaceData,
  shouldUseKeepalive,
} from "@/lib/storage/sync-helpers";
import type { LocalDatabase } from "@/lib/storage/types";

const SYNC_DEBOUNCE_MS = 250;
const SYNC_ERROR_TOAST_ID = "dayflow-cloud-sync-error";

export function clearAllUserLocalCaches(): void {
  clearLocalDbCache();
  clearProfileCache();
  clearSettingsCache();
}

/**
 * Syncs local workspace state, profile, and preferences with Neon PostgreSQL
 * whenever a user is signed in via Better Auth, with strict per-user cache isolation
 * and serialized writes so out-of-order responses never clobber newer edits.
 */
export function CloudSyncProvider() {
  const { data: session } = useSession();
  const userId = session?.user?.id ?? null;

  const applyingRemoteRef = useRef(false);
  const readyRef = useRef(false);
  const prevUserIdRef = useRef<string | null>(null);
  const dirtyWorkspaceRef = useRef(false);
  const dirtyProfileRef = useRef(false);
  const wsInFlightRef = useRef(false);
  const profInFlightRef = useRef(false);
  const wsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const profileTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!userId) {
      readyRef.current = false;
      dirtyWorkspaceRef.current = false;
      dirtyProfileRef.current = false;
      prevUserIdRef.current = null;
      return;
    }

    // Isolate cached data if a different user previously owned this browser's localStorage.
    const storedOwner = readDbOwner();
    if (
      (prevUserIdRef.current && prevUserIdRef.current !== userId) ||
      (storedOwner && storedOwner !== userId)
    ) {
      applyingRemoteRef.current = true;
      try {
        clearAllUserLocalCaches();
      } finally {
        applyingRemoteRef.current = false;
      }
      dirtyWorkspaceRef.current = false;
      dirtyProfileRef.current = false;
    }
    prevUserIdRef.current = userId;

    let cancelled = false;

    const flushWorkspace = async (useKeepalive: boolean) => {
      if (wsTimerRef.current) {
        clearTimeout(wsTimerRef.current);
        wsTimerRef.current = null;
      }
      if (!dirtyWorkspaceRef.current) return;
      if (wsInFlightRef.current && !useKeepalive) return;

      wsInFlightRef.current = true;
      while (dirtyWorkspaceRef.current) {
        const snapshot = readDb();
        const body = JSON.stringify(snapshot);
        const bytes = calculateUtf8Bytes(body);
        if (bytes > MAX_USER_STORAGE_BYTES) {
          toast.error(
            `Storage limit reached (${formatBytes(bytes)} / ${formatBytes(MAX_USER_STORAGE_BYTES)}). Delete older items to sync.`,
            { id: SYNC_ERROR_TOAST_ID }
          );
          break;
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
            break;
          }
        } catch {
          dirtyWorkspaceRef.current = true;
          if (!useKeepalive) {
            toast.error(
              "Network issue while syncing changes. They are saved in this browser for now.",
              { id: SYNC_ERROR_TOAST_ID }
            );
          }
          break;
        }
        if (useKeepalive) break;
      }
      wsInFlightRef.current = false;
    };

    const flushProfile = async (useKeepalive: boolean) => {
      if (profileTimerRef.current) {
        clearTimeout(profileTimerRef.current);
        profileTimerRef.current = null;
      }
      if (!dirtyProfileRef.current) return;
      if (profInFlightRef.current && !useKeepalive) return;

      profInFlightRef.current = true;
      while (dirtyProfileRef.current) {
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
          break;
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
            break;
          }
        } catch {
          dirtyProfileRef.current = true;
          if (!useKeepalive) {
            toast.error("Network issue while syncing profile or settings.", {
              id: SYNC_ERROR_TOAST_ID,
            });
          }
          break;
        }
        if (useKeepalive) break;
      }
      profInFlightRef.current = false;
    };

    async function hydrate() {
      try {
        const [wsRes, profRes] = await Promise.all([
          fetch("/api/workspace", { cache: "no-store" }),
          fetch("/api/profile", { cache: "no-store" }),
        ]);
        if (cancelled) return;

        const currentOwner = readDbOwner();
        const isFirstOwnedLoad = currentOwner === null;

        if (wsRes.ok) {
          const json = (await wsRes.json()) as { workspace?: LocalDatabase };
          // Only apply server state if user hasn't made newer local edits while loading.
          if (!dirtyWorkspaceRef.current) {
            const remote = json.workspace ?? EMPTY_LOCAL_DB;
            if (hasAnyWorkspaceData(remote)) {
              applyingRemoteRef.current = true;
              try {
                writeDb(remote);
                setDbOwner(userId);
              } finally {
                applyingRemoteRef.current = false;
              }
            } else if (isFirstOwnedLoad && hasAnyWorkspaceData(readDb())) {
              // Seed newly created cloud account once only when cache has no previous owner.
              setDbOwner(userId);
              dirtyWorkspaceRef.current = true;
            } else {
              // Server is authoritative empty workspace — don't resurrect deleted items from another device.
              applyingRemoteRef.current = true;
              try {
                writeDb(EMPTY_LOCAL_DB);
                setDbOwner(userId);
              } finally {
                applyingRemoteRef.current = false;
              }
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
              if (json.profile) applyRemoteProfile(json.profile);
              applyRemoteSettings(json.settings ?? null);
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
      if (readyRef.current) {
        if (dirtyWorkspaceRef.current) void flushWorkspace(true);
        if (dirtyProfileRef.current) void flushProfile(true);
      }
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
