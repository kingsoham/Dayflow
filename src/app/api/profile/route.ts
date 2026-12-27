import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { profiles, userSettings } from "@/db/schema";
import { getAuth } from "@/lib/auth";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security/rate-limit";
import {
  MAX_USER_STORAGE_BYTES,
  calculateUtf8Bytes,
  formatBytes,
} from "@/lib/storage/quota";
import { getUserStoredBytes } from "@/lib/storage/server-quota";
import { profileApiBodySchema } from "@/lib/validation/api-schemas";

export const runtime = "nodejs";

async function requireUser() {
  if (!isDatabaseConfigured()) {
    return { error: NextResponse.json({ error: "Database not configured" }, { status: 503 }) };
  }
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { userId: session.user.id, user: session.user };
}

export async function GET() {
  const authResult = await requireUser();
  if ("error" in authResult) return authResult.error;
  const { userId, user } = authResult;
  const db = getDb();

  const [profileRows, settingsRows] = await Promise.all([
    db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1),
    db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1),
  ]);

  const p = profileRows[0];
  const s = settingsRows[0];

  return NextResponse.json(
    {
      profile: p
        ? {
            displayName: p.displayName,
            username: p.username,
            email: p.email || user.email,
            role: p.role,
            bio: p.bio,
            location: p.location,
            website: p.website,
            github: p.github,
            linkedin: p.linkedin,
            avatarDataUrl: p.avatarDataUrl,
            timezone: p.timezone,
            dailyTaskGoal: p.dailyTaskGoal,
            defaultLanding: p.defaultLanding,
            joinedAt: p.joinedAt,
            updatedAt: p.updatedAt,
          }
        : {
            displayName: user.name || "Personal User",
            username: "",
            email: user.email || "",
            role: "Developer",
            bio: "",
            location: "",
            website: "",
            github: "",
            linkedin: "",
            avatarDataUrl: user.image ?? null,
            timezone: "UTC",
            dailyTaskGoal: 4,
            defaultLanding: "/dashboard",
            joinedAt: new Date(user.createdAt).toISOString(),
            updatedAt: new Date(user.updatedAt).toISOString(),
          },
      settings: s
        ? {
            weekStartsOn: s.weekStartsOn,
            timeFormat: s.timeFormat,
            defaultTaskPriority: s.defaultTaskPriority,
            defaultTaskView: s.defaultTaskView,
            dueReminderWindow: s.dueReminderWindow,
            showOverdueDot: s.showOverdueDot,
            completionToasts: s.completionToasts,
            updatedAt: s.updatedAt,
          }
        : null,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PUT(request: Request) {
  const rl = checkRateLimit(`profile-put:${getClientIp(request)}`, 60, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const authResult = await requireUser();
  if ("error" in authResult) return authResult.error;
  const { userId, user } = authResult;

  let rawText: string;
  let parsedBody: unknown;
  try {
    rawText = await request.text();
    parsedBody = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const validated = profileApiBodySchema.safeParse(parsedBody);
  if (!validated.success) {
    return NextResponse.json(
      { error: "Invalid profile or settings payload." },
      { status: 400 }
    );
  }
  const body = validated.data;

  // Enforce hard 500 MB per-user storage cap (combined profile + workspace).
  const incomingProfileBytes = calculateUtf8Bytes(rawText);
  const workspaceBytes = await getUserStoredBytes(userId, {
    excludeProfileAndSettings: true,
  });
  const totalBytes = workspaceBytes + incomingProfileBytes;
  if (totalBytes > MAX_USER_STORAGE_BYTES) {
    return NextResponse.json(
      {
        error: `Storage limit exceeded (${formatBytes(totalBytes)} / ${formatBytes(MAX_USER_STORAGE_BYTES)}). Reduce avatar image size or remove old workspace items.`,
        code: "STORAGE_LIMIT_EXCEEDED",
        usedBytes: totalBytes,
        limitBytes: MAX_USER_STORAGE_BYTES,
      },
      { status: 413 }
    );
  }

  const db = getDb();
  const now = new Date().toISOString();

  if (body.profile) {
    const p = body.profile;
    await db
      .insert(profiles)
      .values({
        userId,
        displayName: p.displayName ?? user.name ?? "Personal User",
        username: p.username ?? "",
        email: p.email ?? user.email ?? "",
        role: p.role ?? "Developer",
        bio: p.bio ?? "",
        location: p.location ?? "",
        website: p.website ?? "",
        github: p.github ?? "",
        linkedin: p.linkedin ?? "",
        avatarDataUrl: p.avatarDataUrl ?? null,
        timezone: p.timezone ?? "UTC",
        dailyTaskGoal: Number.isFinite(p.dailyTaskGoal) ? Number(p.dailyTaskGoal) : 4,
        defaultLanding: p.defaultLanding ?? "/dashboard",
        joinedAt: p.joinedAt ?? now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: profiles.userId,
        set: {
          displayName: p.displayName ?? user.name ?? "Personal User",
          username: p.username ?? "",
          email: p.email ?? user.email ?? "",
          role: p.role ?? "Developer",
          bio: p.bio ?? "",
          location: p.location ?? "",
          website: p.website ?? "",
          github: p.github ?? "",
          linkedin: p.linkedin ?? "",
          avatarDataUrl: p.avatarDataUrl ?? null,
          timezone: p.timezone ?? "UTC",
          dailyTaskGoal: Number.isFinite(p.dailyTaskGoal) ? Number(p.dailyTaskGoal) : 4,
          defaultLanding: p.defaultLanding ?? "/dashboard",
          updatedAt: now,
        },
      });
  }

  if (body.settings) {
    const s = body.settings;
    await db
      .insert(userSettings)
      .values({
        userId,
        weekStartsOn: s.weekStartsOn ?? "sunday",
        timeFormat: s.timeFormat ?? "12h",
        defaultTaskPriority: s.defaultTaskPriority ?? "medium",
        defaultTaskView: s.defaultTaskView ?? "list",
        dueReminderWindow: s.dueReminderWindow ?? "1d",
        showOverdueDot: s.showOverdueDot ?? true,
        completionToasts: s.completionToasts ?? true,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: userSettings.userId,
        set: {
          weekStartsOn: s.weekStartsOn ?? "sunday",
          timeFormat: s.timeFormat ?? "12h",
          defaultTaskPriority: s.defaultTaskPriority ?? "medium",
          defaultTaskView: s.defaultTaskView ?? "list",
          dueReminderWindow: s.dueReminderWindow ?? "1d",
          showOverdueDot: s.showOverdueDot ?? true,
          completionToasts: s.completionToasts ?? true,
          updatedAt: now,
        },
      });
  }

  return NextResponse.json({ ok: true, updatedAt: now });
}
