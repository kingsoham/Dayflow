import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";

export const metadata: Metadata = {
  title: "About",
  description: "About DAYFLOW by OMG India — a personal productivity workspace.",
  alternates: { canonical: "/about" },
  openGraph: { url: "/about", title: "About · DAYFLOW" },
};

export default function AboutPage() {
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
              About DAYFLOW
            </h1>
            <p className="text-xs text-muted-foreground">
              Plan. Organize. Achieve.
            </p>
          </header>

          <p>
            DAYFLOW is a personal productivity web application built for adults
            (18+) to keep tasks, projects, studies, notes, calendar events, goals,
            and habits in one organized workspace.
          </p>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              What you can manage
            </h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>Daily and weekly tasks with List and Kanban Board views.</li>
              <li>Project tracking across features, milestones, issues, and notes.</li>
              <li>Study subjects, chapters, topics, revision queues, and a focus timer.</li>
              <li>Personal notes with autosave, checklists, pinning, and folders.</li>
              <li>Calendars with optional public holiday feeds and linked deadlines.</li>
              <li>Goals, habit streaks, and a 52-week consistency heatmap.</li>
              <li>Productivity analytics calculated strictly from your own records.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              Operator details
            </h2>
            <p className="text-muted-foreground">
              Operated by <strong>OMG India</strong>, Bank Colony, Ahmedpur, Dist.
              Latur, 413515, India. For support or legal inquiries, visit the{" "}
              <Link
                href="/contact"
                className="font-medium text-foreground underline underline-offset-2"
              >
                Contact page
              </Link>{" "}
              or email{" "}
              <a
                href="mailto:soham@omgindia.com"
                className="font-medium text-foreground underline underline-offset-2"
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
            <Link href="/about" className="font-medium text-foreground">
              About
            </Link>
            <Link href="/contact" className="hover:text-foreground">
              Contact
            </Link>
            <Link href="/privacy" className="hover:text-foreground">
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
