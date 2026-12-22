"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui";
import { useAuth } from "@/hooks/useAuth";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export default function LoginPage() {
  const router = useRouter();
  const { login, user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
      router.push("/dashboard");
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
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setErrorMessage(null);
              }}
              placeholder="Enter password"
              className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] bg-white px-3.5 py-2 text-sm text-[#141413] placeholder:text-[#5c5955]"
            />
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

        <div className="mt-5 flex items-center justify-between border-t border-[#f0ede8] pt-4 text-xs text-[#5c5955]">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center font-medium text-[#141413] hover:text-[#c2410c]"
          >
            Open Dashboard
          </Link>
          <Link
            href="/orders"
            className="inline-flex min-h-11 items-center font-medium text-[#141413] hover:text-[#c2410c]"
          >
            Go to Orders
          </Link>
        </div>
      </main>
    </div>
  );
}
