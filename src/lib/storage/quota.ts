export const MAX_USER_STORAGE_MB = 500;
export const MAX_USER_STORAGE_BYTES = MAX_USER_STORAGE_MB * 1024 * 1024; // 524,288,000 bytes (500 MiB)

export interface QuotaUsage {
  usedBytes: number;
  limitBytes: number;
  remainingBytes: number;
  percent: number;
  isNearLimit: boolean;
  isOverLimit: boolean;
}

const encoder = new TextEncoder();

export function calculateUtf8Bytes(value: unknown): number {
  if (typeof value === "string") {
    return encoder.encode(value).byteLength;
  }
  try {
    return encoder.encode(JSON.stringify(value ?? "")).byteLength;
  } catch {
    return 0;
  }
}

export function calculateQuotaUsage(
  usedBytes: number,
  limitBytes: number = MAX_USER_STORAGE_BYTES
): QuotaUsage {
  const safeUsed = Math.max(0, Math.round(usedBytes));
  const safeLimit = Math.max(1, limitBytes);
  const remainingBytes = Math.max(0, safeLimit - safeUsed);
  const percent = Math.min(100, Math.round((safeUsed / safeLimit) * 1000) / 10);
  return {
    usedBytes: safeUsed,
    limitBytes: safeLimit,
    remainingBytes,
    percent,
    isNearLimit: safeUsed / safeLimit >= 0.85,
    isOverLimit: safeUsed > safeLimit,
  };
}

export function formatBytes(bytes: number): string {
  const safe = Math.max(0, bytes);
  if (safe < 1024) return `${safe} B`;
  const kb = safe / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}
