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
  const rl = checkRateLimit(`storage-usage:${getClientIp(request)}`, 60, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database not configured" },
      { status: 503 }
    );
  }

  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const usedBytes = await getUserStoredBytes(session.user.id);
  return NextResponse.json(
    calculateQuotaUsage(usedBytes, MAX_USER_STORAGE_BYTES)
  );
}
