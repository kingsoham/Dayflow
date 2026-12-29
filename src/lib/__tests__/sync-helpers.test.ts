import { describe, expect, it } from "vitest";
import { EMPTY_LOCAL_DB, STORE_UPDATED_EVENT } from "@/lib/storage/local-store";
import {
  KEEPALIVE_MAX_BYTES,
  hasAnyWorkspaceData,
  shouldUseKeepalive,
} from "@/lib/storage/sync-helpers";
import type { LocalDatabase } from "@/lib/storage/types";

describe("sync-helpers", () => {
  it("exports the canonical store update event name", () => {
    expect(STORE_UPDATED_EVENT).toBe("dayflow:store-updated");
  });

  it("returns false for an empty workspace", () => {
    expect(hasAnyWorkspaceData(EMPTY_LOCAL_DB)).toBe(false);
  });

  it("detects data in every single workspace collection", () => {
    const collections: Array<keyof LocalDatabase> = [
      "folders",
      "tasks",
      "inbox",
      "notes",
      "projects",
      "subjects",
      "chapters",
      "study_topics",
      "study_sessions",
      "calendar_events",
      "goals",
      "habits",
      "habit_logs",
      "hackathons",
    ];

    for (const key of collections) {
      const db: LocalDatabase = {
        ...EMPTY_LOCAL_DB,
        [key]: [{ id: `sample-${key}` }],
      };
      expect(hasAnyWorkspaceData(db), `expected true for ${key}`).toBe(true);
    }
  });

  it("enables keepalive only for payloads safely under browser limits", () => {
    expect(shouldUseKeepalive(0)).toBe(false);
    expect(shouldUseKeepalive(1024)).toBe(true);
    expect(shouldUseKeepalive(KEEPALIVE_MAX_BYTES - 1)).toBe(true);
    expect(shouldUseKeepalive(KEEPALIVE_MAX_BYTES)).toBe(false);
    expect(shouldUseKeepalive(500_000)).toBe(false);
  });
});
