import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/shared/brand-mark";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[400px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <Link href="/" className="mb-3">
            <BrandMark />
          </Link>
          <p className="text-xs text-muted-foreground">
            Your Entire Life, In One Flow.
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-6 shadow-[var(--shadow-subtle)]">
          {children}
        </div>
        <div className="mt-6 space-y-1.5 text-center text-xs text-muted-foreground">
          <p>
            <Link href="/about" className="hover:text-foreground underline-offset-2 hover:underline">
              About
            </Link>{" "}
            ·{" "}
            <Link href="/contact" className="hover:text-foreground underline-offset-2 hover:underline">
              Contact
            </Link>{" "}
            ·{" "}
            <Link href="/privacy" className="hover:text-foreground underline-offset-2 hover:underline">
              Privacy
            </Link>{" "}
            ·{" "}
            <Link href="/terms" className="hover:text-foreground underline-offset-2 hover:underline">
              Terms
            </Link>
          </p>
          <p className="text-[11px]">
            OMG India · Bank Colony, Ahmedpur, Dist. Latur, 413515, India
          </p>
        </div>
      </div>
    </div>
  );
}
