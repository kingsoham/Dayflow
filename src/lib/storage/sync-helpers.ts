import type { LocalDatabase } from "./types";

export const KEEPALIVE_MAX_BYTES = 60_000;

/**
 * Returns true if any of the 13 workspace collections contains at least one record.
 */
export function hasAnyWorkspaceData(db: LocalDatabase): boolean {
  return (
    db.folders.length > 0 ||
    db.tasks.length > 0 ||
    db.inbox.length > 0 ||
    db.notes.length > 0 ||
    db.projects.length > 0 ||
    db.subjects.length > 0 ||
    db.chapters.length > 0 ||
    db.study_topics.length > 0 ||
    db.study_sessions.length > 0 ||
    db.calendar_events.length > 0 ||
    db.goals.length > 0 ||
    db.habits.length > 0 ||
    db.habit_logs.length > 0 ||
    db.hackathons.length > 0
  );
}

/**
 * Browser fetch keepalive payloads are capped around 64 KB.
 * Only opt into keepalive when the serialized body fits safely beneath that cap.
 */
export function shouldUseKeepalive(byteLength: number): boolean {
  return byteLength > 0 && byteLength < KEEPALIVE_MAX_BYTES;
}
