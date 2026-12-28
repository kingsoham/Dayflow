import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create a free DAYFLOW account (18+ only).",
  alternates: { canonical: "/signup" },
  openGraph: { url: "/signup", title: "Create account · DAYFLOW" },
};

export default function SignupLayout({ children }: { children: ReactNode }) {
  return children;
}
