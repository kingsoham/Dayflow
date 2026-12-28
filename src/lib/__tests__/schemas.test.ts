import { describe, expect, it } from "vitest";
import {
  forgotPasswordSchema,
  loginSchema,
  quickCaptureSchema,
  signupSchema,
} from "@/lib/validation/schemas";

describe("auth validation schemas", () => {
  it("validates login credentials", () => {
    expect(
      loginSchema.safeParse({ email: "user@example.com", password: "secret12" })
        .success
    ).toBe(true);
    expect(
      loginSchema.safeParse({ email: "bad-email", password: "secret12" }).success
    ).toBe(false);
    expect(
      loginSchema.safeParse({ email: "user@example.com", password: "secret" })
        .success
    ).toBe(false);
  });

  it("validates signup fields", () => {
    expect(
      signupSchema.safeParse({
        displayName: "Alex Rivera",
        email: "alex@example.com",
        password: "strong-password",
        consent: true,
      }).success
    ).toBe(true);
    expect(
      signupSchema.safeParse({
        displayName: "Alex Rivera",
        email: "alex@example.com",
        password: "strong-password",
        consent: false,
      }).success
    ).toBe(false);
    expect(
      signupSchema.safeParse({
        displayName: "A",
        email: "alex@example.com",
        password: "strong-password",
        consent: true,
      }).success
    ).toBe(false);
    expect(
      signupSchema.safeParse({
        displayName: "Alex",
        email: "alex@example.com",
        password: "short",
        consent: true,
      }).success
    ).toBe(false);
  });

  it("validates forgot password email", () => {
    expect(
      forgotPasswordSchema.safeParse({ email: "alex@example.com" }).success
    ).toBe(true);
    expect(forgotPasswordSchema.safeParse({ email: "" }).success).toBe(false);
  });
});

describe("quickCaptureSchema", () => {
  it("allows capture with just a title", () => {
    const parsed = quickCaptureSchema.safeParse({ title: "Buy notebook" });
    expect(parsed.success).toBe(true);
  });

  it("rejects blank or whitespace-only titles", () => {
    expect(quickCaptureSchema.safeParse({ title: "   " }).success).toBe(false);
  });

  it("rejects overly long titles", () => {
    expect(
      quickCaptureSchema.safeParse({ title: "a".repeat(201) }).success
    ).toBe(false);
  });
});
