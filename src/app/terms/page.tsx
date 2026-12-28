import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "Terms governing use of DAYFLOW by OMG India.",
  alternates: { canonical: "/terms" },
  openGraph: { url: "/terms", title: "Terms & Conditions · DAYFLOW" },
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="mb-8 flex items-center justify-between border-b border-border pb-5">
          <Link href="/dashboard" prefetch={false}>
            <BrandMark />
          </Link>
          <Link
            href="/dashboard"
            prefetch={false}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to app
          </Link>
        </div>

        <article className="space-y-6 text-sm leading-relaxed text-foreground/90">
          <header className="space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Terms &amp; Conditions
            </h1>
            <p className="text-xs text-muted-foreground">
              Last updated: December 26, 2026
            </p>
          </header>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              1. Using DAYFLOW
            </h2>
            <p>
              DAYFLOW is a personal productivity workspace operated by{" "}
              <strong>OMG India</strong> for managing tasks, projects, studies, notes,
              calendars, goals, and habits. You agree to use the app lawfully and not
              attempt to disrupt security or access another user&apos;s data.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              2. Eligibility (18+ only)
            </h2>
            <p>
              You must be at least <strong>18 years old</strong> to create an account
              or use DAYFLOW. By creating an account, you confirm that you meet this
              age requirement.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              3. Accounts, storage limit &amp; data ownership
            </h2>
            <p>
              You own all content you create in DAYFLOW. Each account includes up to{" "}
              <strong>500 MB</strong> of total stored data across tasks, projects,
              notes, studies, calendar events, goals, habits, and profile details. When
              cloud authentication is enabled, you are responsible for keeping your
              password confidential. In local browser mode, clearing browser storage
              permanently removes data stored on that device.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              4. Acceptable content
            </h2>
            <p>
              Do not store illegal content, malicious code, or copyrighted material
              you do not have permission to use. External links saved inside projects
              and study topics must use <code className="font-mono text-xs">http://</code>{" "}
              or <code className="font-mono text-xs">https://</code> URLs.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              5. Payments
            </h2>
            <p>
              DAYFLOW currently does not offer paid subscriptions, checkout, or
              in-app billing. If paid plans are introduced in the future, full pricing,
              taxes, and refund/cancellation terms will be published before launch.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              6. Availability &amp; liability
            </h2>
            <p>
              The application is provided &ldquo;as is&rdquo; without warranties of
              uninterrupted availability or fitness for a specific purpose. Please
              keep separate backups of critical records.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              7. Governing law &amp; contact
            </h2>
            <p>
              These terms are governed by the laws of India, with disputes subject
              to the courts having jurisdiction over{" "}
              <strong>Ahmedpur, Dist. Latur, India</strong>. For questions or
              complaints, visit our{" "}
              <Link href="/contact" className="font-medium underline underline-offset-2">
                Contact page
              </Link>{" "}
              or email{" "}
              <a
                href="mailto:soham@omgindia.com"
                className="font-medium underline underline-offset-2"
              >
                soham@omgindia.com
              </a>
              .
            </p>
          </section>
        </article>

        <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-xs text-muted-foreground">
          <span>OMG India · Bank Colony, Ahmedpur, Dist. Latur, 413515, India</span>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/about" className="hover:text-foreground">
              About
            </Link>
            <Link href="/contact" className="hover:text-foreground">
              Contact
            </Link>
            <Link href="/privacy" className="hover:text-foreground">
              Privacy Policy
            </Link>
            <Link href="/terms" className="font-medium text-foreground">
              Terms &amp; Conditions
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
