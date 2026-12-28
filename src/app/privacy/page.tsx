import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How OMG India handles, stores, uses, and protects your data in DAYFLOW.",
  alternates: { canonical: "/privacy" },
  openGraph: { url: "/privacy", title: "Privacy Policy · DAYFLOW" },
};

export default function PrivacyPolicyPage() {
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
              Privacy Policy
            </h1>
            <p className="text-xs text-muted-foreground">
              Last updated: December 26, 2026
            </p>
          </header>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              1. Who we are &amp; what this covers
            </h2>
            <p>
              This policy explains how <strong>OMG India</strong> (&ldquo;DAYFLOW&rdquo;,
              &ldquo;we&rdquo;) handles personal and workspace information in plain
              language. It is designed with India&apos;s{" "}
              <strong>Digital Personal Data Protection Act, 2023 (DPDP Act)</strong>{" "}
              and the <strong>IT Act, 2000 (SPDI Rules, 2011)</strong> in mind.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              2. Age eligibility (18+ only)
            </h2>
            <p>
              DAYFLOW is strictly for individuals aged <strong>18 years and older</strong>.
              We do not knowingly collect personal data from anyone under 18. If you
              believe a minor has submitted personal information, please contact our
              Grievance Officer below so it can be deleted promptly.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              3. Data we collect &amp; why
            </h2>
            <p>We collect only the information needed to run your workspace:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong>Account details (cloud mode):</strong> name, email
                address, and hashed password handled by Better Auth in Neon
                PostgreSQL, used strictly to sign you in and isolate your workspace.
              </li>
              <li>
                <strong>Optional profile details you enter:</strong> display name,
                username, role, bio, location, social links, timezone, default landing
                page, daily task target, and optional avatar image.
              </li>
              <li>
                <strong>Workspace content you create:</strong> folders, tasks,
                subtasks, inbox captures, notes, checklists, projects, milestones,
                features, issues, study subjects, chapters, topics, study sessions,
                calendar events, goals, habit logs, and app preferences.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              4. Where your data is stored &amp; how long we keep it
            </h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong>Cloud storage (production):</strong> When cloud
                authentication is enabled (such as on{" "}
                <code className="font-mono text-xs">dayflow.cc.cd</code>), data is
                stored in serverless PostgreSQL hosted by Neon with per-user isolation
                on every server query and cached temporarily in your browser for fast
                loading. Records are kept until you delete them or ask us to close
                your account.
              </li>
              <li>
                <strong>Local-only fallback (self-hosted without a database):</strong>{" "}
                If deployed without a database URL, workspace data stays solely in
                your browser&apos;s{" "}
                <code className="font-mono text-xs">localStorage</code> on your device
                until you delete items or clear site storage.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              5. Third-party services &amp; tracking
            </h2>
            <p>
              OMG India does <strong>not</strong> sell personal data, show ads, or use
              analytics SDKs, advertising pixels, chat widgets, or tracking cookies.
              Only the following functional services are contacted:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong>Fontshare (api.fontshare.com):</strong> loads the Satoshi web
                font stylesheet (your browser shares standard request headers such as
                IP address).
              </li>
              <li>
                <strong>Google Calendar public holiday feed / API</strong>{" "}
                (and fallback <strong>Nager.Date</strong> at{" "}
                <code className="font-mono text-xs">date.nager.at</code>): our server
                route fetches public holiday dates using only the selected country
                code and year. No personal workspace data is sent.
              </li>
              <li>
                <strong>Neon (neon.tech):</strong> hosts the serverless PostgreSQL
                database storing account and workspace records when signed in.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              6. Cookies &amp; local storage
            </h2>
            <p>
              DAYFLOW uses only essential browser storage for your light/dark theme,
              preferences, workspace data (in local mode), and authentication session
              cookies (in cloud mode). Because no non-essential tracking or marketing
              cookies are used, no advertising cookie banner is shown.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              7. Your rights (access, correction, deletion)
            </h2>
            <p>
              You can edit your profile on <strong>Profile</strong>, change defaults
              on <strong>Settings</strong>, and restore or permanently delete items in{" "}
              <strong>Trash</strong>. You may also withdraw consent or request data
              correction or account deletion by contacting our Grievance Officer below.
            </p>
          </section>

          <section className="space-y-2.5 rounded-lg border border-border bg-surface p-4">
            <h2 className="text-base font-semibold text-foreground">
              8. Grievance Officer &amp; contact
            </h2>
            <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Name</dt>
                <dd className="font-medium text-foreground">Soham Khandade</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Designation</dt>
                <dd className="font-medium text-foreground">Grievance Officer</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Email</dt>
                <dd className="font-medium text-foreground">
                  <a
                    href="mailto:sadashivkhandade1011@gmail.com"
                    className="hover:underline"
                  >
                    sadashivkhandade1011@gmail.com
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Phone</dt>
                <dd className="font-medium text-foreground">
                  <a href="tel:9623202892" className="hover:underline">
                    9623202892
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Company support</dt>
                <dd className="font-medium text-foreground">
                  <a href="mailto:soham@omgindia.com" className="hover:underline">
                    soham@omgindia.com
                  </a>
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground">Address</dt>
                <dd className="font-medium text-foreground">
                  OMG India, Bank Colony, Ahmedpur, Dist. Latur, 413515, India
                </dd>
              </div>
            </dl>
            <p className="pt-1 text-xs text-muted-foreground">
              Complaints will be acknowledged within 48 hours and resolved within one
              month of receipt.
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
            <Link href="/privacy" className="font-medium text-foreground">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-foreground">
              Terms &amp; Conditions
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
