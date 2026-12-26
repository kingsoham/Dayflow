import { describe, expect, it } from "vitest";
import {
  MAX_USER_STORAGE_BYTES,
  calculateQuotaUsage,
  calculateUtf8Bytes,
  formatBytes,
} from "@/lib/storage/quota";

describe("storage quota helpers", () => {
  it("uses exactly 500 MiB as the per-user cap", () => {
    expect(MAX_USER_STORAGE_BYTES).toBe(500 * 1024 * 1024);
  });

  it("measures UTF-8 byte length accurately for ASCII and multibyte text", () => {
    expect(calculateUtf8Bytes("abc")).toBe(3);
    expect(calculateUtf8Bytes("नमस्ते")).toBe(18);
    expect(calculateUtf8Bytes({ a: 1 })).toBe(7);
  });

  it("computes remaining, percent, near-limit, and over-limit states", () => {
    const ok = calculateQuotaUsage(100 * 1024 * 1024);
    expect(ok.isNearLimit).toBe(false);
    expect(ok.isOverLimit).toBe(false);
    expect(ok.percent).toBe(20);

    const near = calculateQuotaUsage(450 * 1024 * 1024);
    expect(near.isNearLimit).toBe(true);
    expect(near.isOverLimit).toBe(false);

    const over = calculateQuotaUsage(MAX_USER_STORAGE_BYTES + 1024);
    expect(over.isOverLimit).toBe(true);
    expect(over.remainingBytes).toBe(0);
    expect(over.percent).toBe(100);
  });

  it("formats byte sizes cleanly", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(500 * 1024 * 1024)).toBe("500 MB");
  });
});
