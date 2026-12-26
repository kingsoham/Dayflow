"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center text-foreground">
      <div className="max-w-sm space-y-4 rounded-lg border border-border bg-surface p-6">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-danger-soft text-danger">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <h1 className="text-base font-semibold tracking-tight">
            Something went wrong
          </h1>
          <p className="text-xs text-muted-foreground">
            An unexpected error occurred. Your saved data is safe — try reloading this page.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2">
          <Button size="sm" variant="default" onClick={() => reset()}>
            Try again
          </Button>
          <Link href="/dashboard">
            <Button size="sm" variant="outline">
              Go to Dashboard
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
