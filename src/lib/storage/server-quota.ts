import { neon } from "@neondatabase/serverless";

/**
 * Sum the exact stored byte footprint for one user across all DAYFLOW tables
 * in Neon PostgreSQL using pg_column_size.
 */
export async function getUserStoredBytes(
  userId: string,
  options?: { excludeWorkspace?: boolean; excludeProfileAndSettings?: boolean }
): Promise<number> {
  const url = process.env.DATABASE_URL;
  if (!url) return 0;

  const sql = neon(url);
  const parts: string[] = [];

  if (!options?.excludeProfileAndSettings) {
    parts.push(
      `COALESCE((SELECT SUM(pg_column_size(t)) FROM profiles t WHERE t.user_id = $1), 0)`,
      `COALESCE((SELECT SUM(pg_column_size(t)) FROM user_settings t WHERE t.user_id = $1), 0)`
    );
  }

  if (!options?.excludeWorkspace) {
    const workspaceTables = [
      "folders",
      "projects",
      "tasks",
      "inbox_items",
      "notes",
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
    for (const tbl of workspaceTables) {
      parts.push(
        `COALESCE((SELECT SUM(pg_column_size(t)) FROM ${tbl} t WHERE t.user_id = $1), 0)`
      );
    }
  }

  if (parts.length === 0) return 0;

  const query = `SELECT (${parts.join(" + ")})::bigint AS total_bytes`;
  const rows = await sql.query(query, [userId]);
  const total = Number(rows[0]?.total_bytes ?? 0);
  return Number.isFinite(total) ? total : 0;
}
