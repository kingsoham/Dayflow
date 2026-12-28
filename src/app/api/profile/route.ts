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
    return {
      error: NextResponse.json(
        { error: "Database not configured" },
        { status: 503 }
      ),
    };
  }
  try {
    const session = await getAuth().api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
      return {
        error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      };
    }
    return { userId: session.user.id, user: session.user };
  } catch {
    return {
      error: NextResponse.json(
        { error: "Unable to verify session." },
        { status: 500 }
      ),
    };
  }
}

export async function GET() {
  const authResult = await requireUser();
  if ("error" in authResult) return authResult.error;
  const { userId, user } = authResult;
  const db = getDb();

  let profileRows;
  let settingsRows;
  try {
    [profileRows, settingsRows] = await Promise.all([
      db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1),
      db
        .select()
        .from(userSettings)
        .where(eq(userSettings.userId, userId))
        .limit(1),
    ]);
  } catch {
    return NextResponse.json(
      { error: "Unable to load profile." },
      { status: 500 }
    );
  }

  const p = profileRows[0];
  const s = settingsRows[0];

  return NextResponse.json(
    {
      profile: p
        ? {
            displayName: p.displayName,
            username: p.username,
            email: user.email || p.email,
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
  const authResult = await requireUser();
  if ("error" in authResult) return authResult.error;
  const { userId, user } = authResult;

  const rl = checkRateLimit(
    `profile-put:${userId}:${getClientIp(request)}`,
    60,
    60_000
  );
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const declaredLen = Number(request.headers.get("content-length") ?? "0");
  if (declaredLen > 5 * 1024 * 1024) {
    return NextResponse.json(
      { error: "Profile payload too large." },
      { status: 413 }
    );
  }

  let rawText: string;
  let parsedBody: unknown;
  try {
    rawText = await request.text();
    if (calculateUtf8Bytes(rawText) > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Profile payload too large." },
        { status: 413 }
      );
    }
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
  let workspaceBytes = 0;
  try {
    workspaceBytes = await getUserStoredBytes(userId, {
      excludeProfileAndSettings: true,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to verify storage quota." },
      { status: 500 }
    );
  }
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

  try {
    if (body.profile) {
      const p = body.profile;
      const updateSet: Record<string, unknown> = {
        email: user.email || "",
        updatedAt: now,
      };
      if (p.displayName !== undefined) updateSet.displayName = p.displayName;
      if (p.username !== undefined) updateSet.username = p.username;
      if (p.role !== undefined) updateSet.role = p.role;
      if (p.bio !== undefined) updateSet.bio = p.bio;
      if (p.location !== undefined) updateSet.location = p.location;
      if (p.website !== undefined) updateSet.website = p.website;
      if (p.github !== undefined) updateSet.github = p.github;
      if (p.linkedin !== undefined) updateSet.linkedin = p.linkedin;
      if (p.avatarDataUrl !== undefined) updateSet.avatarDataUrl = p.avatarDataUrl;
      if (p.timezone !== undefined) updateSet.timezone = p.timezone;
      if (p.dailyTaskGoal !== undefined) updateSet.dailyTaskGoal = p.dailyTaskGoal;
      if (p.defaultLanding !== undefined) updateSet.defaultLanding = p.defaultLanding;

      await db
        .insert(profiles)
        .values({
          userId,
          displayName: p.displayName ?? user.name ?? "Personal User",
          username: p.username ?? "",
          email: user.email ?? "",
          role: p.role ?? "Developer",
          bio: p.bio ?? "",
          location: p.location ?? "",
          website: p.website ?? "",
          github: p.github ?? "",
          linkedin: p.linkedin ?? "",
          avatarDataUrl: p.avatarDataUrl ?? null,
          timezone: p.timezone ?? "UTC",
          dailyTaskGoal: p.dailyTaskGoal ?? 4,
          defaultLanding: p.defaultLanding ?? "/dashboard",
          joinedAt: p.joinedAt ?? now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: profiles.userId,
          set: updateSet,
        });
    }

    if (body.settings) {
      const s = body.settings;
      const updateSet: Record<string, unknown> = { updatedAt: now };
      if (s.weekStartsOn !== undefined) updateSet.weekStartsOn = s.weekStartsOn;
      if (s.timeFormat !== undefined) updateSet.timeFormat = s.timeFormat;
      if (s.defaultTaskPriority !== undefined) {
        updateSet.defaultTaskPriority = s.defaultTaskPriority;
      }
      if (s.defaultTaskView !== undefined) updateSet.defaultTaskView = s.defaultTaskView;
      if (s.dueReminderWindow !== undefined) {
        updateSet.dueReminderWindow = s.dueReminderWindow;
      }
      if (s.showOverdueDot !== undefined) updateSet.showOverdueDot = s.showOverdueDot;
      if (s.completionToasts !== undefined) {
        updateSet.completionToasts = s.completionToasts;
      }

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
          set: updateSet,
        });
    }
  } catch {
    return NextResponse.json(
      { error: "Unable to save profile." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, updatedAt: now });
}
