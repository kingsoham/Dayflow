import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your DAYFLOW personal productivity workspace.",
  alternates: { canonical: "/login" },
  openGraph: { url: "/login", title: "Sign in · DAYFLOW" },
};

export default function LoginLayout({ children }: { children: ReactNode }) {
  return children;
}
