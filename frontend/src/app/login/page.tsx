"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui";
import { useAuth } from "@/hooks/useAuth";

function getSafeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/dashboard";
  }
  return rawNext;
}

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get("next"));
  const { login, user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? "Check your login details.");
      return;
    }

    setIsSubmitting(true);
    try {
      await login(parsed.data);
      router.push(nextPath);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Invalid email or password."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f4f2ee] px-4 py-8">
      <main className="w-full max-w-md rounded-2xl border border-[#e6e2dc] bg-white p-6 sm:p-8">
        <div className="flex items-center gap-3 border-b border-[#f0ede8] pb-5">
          <svg
            className="h-8 w-8 shrink-0"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M5 17.5C5 12.25 9.03 8 14 8C18.97 8 23 12.25 23 17.5"
              stroke="#141413"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M3.5 18.5H24.5"
              stroke="#141413"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="14" cy="5.5" r="2" fill="#c2410c" />
            <path
              d="M8.5 22.5H19.5"
              stroke="#c2410c"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[#141413]">
              Passline POS Sign In
            </h1>
            <p className="text-xs text-[#5c5955]">
              Access floor orders, kitchen display, and checkout
            </p>
          </div>
        </div>

        {user ? (
          <div className="mt-5 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-900">
            <p className="font-semibold">
              Signed in as {user.name} ({user.role})
            </p>
            <Link
              href="/dashboard"
              className="mt-2 inline-flex min-h-11 items-center font-semibold text-[#c2410c] underline"
            >
              Continue to Dashboard
            </Link>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-sm font-medium text-[#141413]"
            >
              Staff Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setErrorMessage(null);
              }}
              placeholder="staff@restaurant.local"
              className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] bg-white px-3.5 py-2 text-sm text-[#141413] placeholder:text-[#5c5955]"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-sm font-medium text-[#141413]"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setErrorMessage(null);
                }}
                placeholder="Enter password"
                className="min-h-11 w-full rounded-md border border-[#cfc9c0] bg-white px-3.5 py-2 pr-11 text-sm text-[#141413] placeholder:text-[#5c5955]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-[#5c5955] hover:text-[#141413] focus:outline-none focus:ring-2 focus:ring-[#c2410c]"
              >
                {showPassword ? (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {errorMessage ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-800"
            >
              {errorMessage}
            </div>
          ) : null}

          <Button
            type="submit"
            variant="accent"
            size="lg"
            disabled={isSubmitting}
            className="w-full"
          >
            {isSubmitting ? "Signing in..." : "Sign in"}
          </Button>
        </form>

      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f4f2ee]" />}>
      <LoginPageContent />
    </Suspense>
  );
}
