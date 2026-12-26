import type { Metadata } from "next";
import { Providers } from "@/components/providers";
import "./globals.css";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://dayflow.cc.cd";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  applicationName: "DAYFLOW",
  title: {
    default: "DAYFLOW — Simple Task Manager & Personal Productivity App",
    template: "%s · DAYFLOW",
  },
  description:
    "DAYFLOW is a simple task manager, daily planner, project manager, study planner, habit tracker, and note-taking app in one calm workspace by OMG India.",
  keywords: [
    "DAYFLOW",
    "task manager",
    "simple task manager",
    "personal productivity app",
    "daily planner",
    "to-do list app",
    "project manager",
    "study planner",
    "habit tracker",
    "note taking app",
    "goal tracker",
    "calendar planner",
  ],
  authors: [{ name: "OMG India", url: APP_URL }],
  creator: "OMG India",
  publisher: "OMG India",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: APP_URL,
    siteName: "DAYFLOW",
    title: "DAYFLOW — Simple Task Manager & Personal Productivity App",
    description:
      "Manage tasks, projects, studies, notes, calendar events, goals, and habits in one calm personal workspace.",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "DAYFLOW — Plan. Organize. Achieve.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "DAYFLOW — Simple Task Manager & Personal Productivity App",
    description:
      "Manage tasks, projects, studies, notes, calendar events, goals, and habits in one calm personal workspace.",
    images: ["/twitter-image"],
  },
};

const structuredDataJsonLd = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: "DAYFLOW",
      alternateName: [
        "DAYFLOW — Plan. Organize. Achieve.",
        "DAYFLOW Task Manager",
      ],
      url: APP_URL,
      publisher: {
        "@type": "Organization",
        name: "OMG India",
        url: APP_URL,
      },
    },
    {
      "@type": "SoftwareApplication",
      name: "DAYFLOW",
      applicationCategory: "ProductivityApplication",
      operatingSystem: "Web",
      url: APP_URL,
      description:
        "A simple task manager, daily planner, project manager, study planner, habit tracker, calendar, and note-taking workspace for adults (18+).",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "INR",
      },
      publisher: {
        "@type": "Organization",
        name: "OMG India",
        email: "soham@omgindia.com",
      },
    },
  ],
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,600,700&display=swap"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: structuredDataJsonLd }}
        />
      </head>
      <body className="min-h-full bg-background text-foreground flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
