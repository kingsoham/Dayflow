"use client";

import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";

export default function ForgotPasswordPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-foreground">
          Reset your password
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Self-service password reset emails are being configured.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-muted/40 p-4 text-xs text-muted-foreground">
        <Mail className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
        <p className="leading-relaxed">
          Need help regaining access to your account? Contact support at{" "}
          <a
            href="mailto:soham@omgindia.com"
            className="font-medium text-foreground underline underline-offset-2"
          >
            soham@omgindia.com
          </a>{" "}
          from your registered email address.
        </p>
      </div>

      <Link
        href="/login"
        className="flex items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to sign in
      </Link>
    </div>
  );
}
