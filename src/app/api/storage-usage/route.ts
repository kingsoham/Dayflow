import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { getAuth } from "@/lib/auth";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security/rate-limit";
import {
  MAX_USER_STORAGE_BYTES,
  calculateQuotaUsage,
} from "@/lib/storage/quota";
import { getUserStoredBytes } from "@/lib/storage/server-quota";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database not configured" },
      { status: 503 }
    );
  }

  let userId: string;
  try {
    const session = await getAuth().api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    userId = session.user.id;
  } catch {
    return NextResponse.json(
      { error: "Unable to verify session." },
      { status: 500 }
    );
  }

  const rl = checkRateLimit(
    `storage-usage:${userId}:${getClientIp(request)}`,
    60,
    60_000
  );
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  try {
    const usedBytes = await getUserStoredBytes(userId);
    return NextResponse.json(
      calculateQuotaUsage(usedBytes, MAX_USER_STORAGE_BYTES),
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to calculate storage usage." },
      { status: 500 }
    );
  }
}
