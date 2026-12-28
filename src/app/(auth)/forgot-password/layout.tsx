import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Request password reset assistance for your DAYFLOW account.",
  alternates: { canonical: "/forgot-password" },
  openGraph: { url: "/forgot-password", title: "Reset password · DAYFLOW" },
};

export default function ForgotPasswordLayout({ children }: { children: ReactNode }) {
  return children;
}
