import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";

export const metadata: Metadata = {
  title: "Contact",
  description: "Support and Grievance Officer contact details for DAYFLOW by OMG India.",
  alternates: { canonical: "/contact" },
  openGraph: { url: "/contact", title: "Contact · DAYFLOW" },
};

export default function ContactPage() {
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
              Contact &amp; Support
            </h1>
            <p className="text-xs text-muted-foreground">
              Official contact and grievance details for DAYFLOW by OMG India.
            </p>
          </header>

          <section className="rounded-lg border border-border bg-surface p-5 space-y-3">
            <h2 className="text-base font-semibold text-foreground">
              General Support
            </h2>
            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Company name</dt>
                <dd className="mt-0.5 font-medium text-foreground">OMG India</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Company email</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  <a href="mailto:soham@omgindia.com" className="hover:underline">
                    soham@omgindia.com
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Phone</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  <a href="tel:9623202892" className="hover:underline">
                    9623202892
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Address</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  Bank Colony, Ahmedpur, Dist. Latur, 413515, India
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-lg border border-border bg-surface p-5 space-y-3">
            <h2 className="text-base font-semibold text-foreground">
              Grievance Officer
            </h2>
            <p className="text-xs text-muted-foreground">
              Published in line with the IT (SPDI) Rules, 2011 and Consumer Protection
              (E-Commerce) Rules, 2020. Complaints are acknowledged within 48 hours and
              resolved within one month of receipt.
            </p>
            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Name</dt>
                <dd className="mt-0.5 font-medium text-foreground">Soham Khandade</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Designation</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  Grievance Officer
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Email</dt>
                <dd className="mt-0.5 font-medium text-foreground">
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
                <dd className="mt-0.5 font-medium text-foreground">
                  <a href="tel:9623202892" className="hover:underline">
                    9623202892
                  </a>
                </dd>
              </div>
            </dl>
          </section>
        </article>

        <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-xs text-muted-foreground">
          <span>OMG India · Bank Colony, Ahmedpur, Dist. Latur, 413515, India</span>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/about" className="hover:text-foreground">
              About
            </Link>
            <Link href="/contact" className="font-medium text-foreground">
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
