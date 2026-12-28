"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { signUp } from "@/lib/auth-client";
import { readProfile } from "@/lib/storage/profile-store";
import {
  safeNextRedirect,
  signupSchema,
  type SignupInput,
} from "@/lib/validation/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      displayName: "",
      email: "",
      password: "",
      consent: false,
    },
  });

  async function onSubmit(values: SignupInput) {
    setSubmitting(true);
    try {
      const { error } = await signUp.email({
        name: values.displayName,
        email: values.email,
        password: values.password,
        ageConfirmed: true,
        consentAt: new Date(),
      } as Parameters<typeof signUp.email>[0]);

      if (error) {
        toast.error(error.message || "Could not create account.");
        return;
      }

      toast.success("Account created! Welcome to DAYFLOW.");
      const defaultLanding = readProfile().defaultLanding || "/dashboard";
      const next = safeNextRedirect(searchParams.get("next"), defaultLanding);
      router.push(next);
      router.refresh();
    } catch {
      toast.error("Unable to create account right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-foreground">
          Create your workspace
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Everything you plan, study, and build — in one calm place.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="displayName" className="text-xs font-medium text-foreground">
            Name
          </label>
          <Input
            id="displayName"
            type="text"
            autoComplete="name"
            placeholder="Your name"
            {...register("displayName")}
          />
          {errors.displayName && (
            <p className="text-xs text-danger">{errors.displayName.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="email" className="text-xs font-medium text-foreground">
            Email
          </label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            {...register("email")}
          />
          {errors.email && (
            <p className="text-xs text-danger">{errors.email.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="password" className="text-xs font-medium text-foreground">
            Password
          </label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              className="pr-9"
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="text-xs text-danger">{errors.password.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="flex items-start gap-2.5 text-xs leading-relaxed text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-accent"
              {...register("consent")}
            />
            <span>
              I confirm that I am <strong>18 years or older</strong>, agree to the{" "}
              <Link
                href="/privacy"
                className="font-medium text-foreground underline underline-offset-2"
              >
                Privacy Policy
              </Link>{" "}
              and{" "}
              <Link
                href="/terms"
                className="font-medium text-foreground underline underline-offset-2"
              >
                Terms &amp; Conditions
              </Link>
              , and consent to my name and email being used to create and manage my
              DAYFLOW account.
            </span>
          </label>
          {errors.consent && (
            <p className="text-xs text-danger">{errors.consent.message}</p>
          )}
        </div>

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Create account
        </Button>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-foreground hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="py-8 text-center text-xs text-muted-foreground">Loading...</div>}>
      <SignupForm />
    </Suspense>
  );
}
