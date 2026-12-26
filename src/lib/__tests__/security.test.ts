import { describe, expect, it } from "vitest";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  isValidAvatarDataUrl,
  profileApiBodySchema,
} from "@/lib/validation/api-schemas";

describe("security helpers", () => {
  it("enforces sliding-window rate limits and returns retryAfterSec", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(1);
  });

  it("validates avatar data URLs strictly", () => {
    expect(isValidAvatarDataUrl(null)).toBe(true);
    expect(isValidAvatarDataUrl("data:image/png;base64,iVBORw0KGgo=")).toBe(true);
    expect(isValidAvatarDataUrl("data:image/svg+xml;base64,PHN2Zz4=")).toBe(false);
    expect(isValidAvatarDataUrl("javascript:alert(1)")).toBe(false);
  });

  it("rejects unexpected fields on profile API payload", () => {
    expect(
      profileApiBodySchema.safeParse({
        profile: { displayName: "Soham", isAdmin: true },
      }).success
    ).toBe(false);
    expect(
      profileApiBodySchema.safeParse({
        profile: { displayName: "Soham", dailyTaskGoal: 5 },
      }).success
    ).toBe(true);
  });
});
