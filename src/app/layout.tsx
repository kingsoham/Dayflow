import type { Metadata } from "next";
import { Providers } from "@/components/providers";
import "./globals.css";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://dayflow.cc.cd";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: "DAYFLOW — Plan. Organize. Achieve.",
    template: "%s · DAYFLOW",
  },
  description:
    "Manage tasks, projects, studies, notes, deadlines, goals, and habits in one calm personal workspace.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: APP_URL,
    siteName: "DAYFLOW",
    title: "DAYFLOW — Plan. Organize. Achieve.",
    description:
      "Manage tasks, projects, studies, notes, deadlines, goals, and habits in one calm personal workspace.",
  },
};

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
      </head>
      <body className="min-h-full bg-background text-foreground flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
