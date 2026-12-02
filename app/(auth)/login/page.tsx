"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import AuthSplitLayout from "@/components/features/AuthSplitLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { loginSchema } from "@/lib/validators/auth";

const demoEmail = process.env.NEXT_PUBLIC_DEMO_EMAIL ?? "";
const demoPassword = process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? "";

function getSafeNextPath() {
  const next = new URLSearchParams(window.location.search).get("next");
  if (
    !next ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.startsWith("/\\")
  ) {
    return "/home";
  }

  const nextUrl = new URL(next, window.location.origin);
  if (nextUrl.origin !== window.location.origin) {
    return "/home";
  }

  return `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`;
}

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function redirectHome() {
    router.push(getSafeNextPath());
    router.refresh();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");

    const result = loginSchema.safeParse({ identifier, password });
    if (!result.success) {
      setErrorMessage(result.error.issues[0]?.message ?? "Enter your sign-in details.");
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const signInResult = result.data.identifier.includes("@")
        ? await supabase.auth.signInWithPassword({
          email: result.data.identifier,
          password: result.data.password,
        })
        : await supabase.auth.signInWithPassword({
          phone: result.data.identifier,
          password: result.data.password,
        });

      if (signInResult.error) {
        setErrorMessage("Incorrect details. Please try again.");
        return;
      }

      redirectHome();
    } catch {
      setErrorMessage("Incorrect details. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setErrorMessage("");
    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}${getSafeNextPath()}`,
        },
      });

      if (error) {
        setErrorMessage("Google sign-in isn't set up yet.");
      }
    } catch {
      setErrorMessage("Google sign-in isn't set up yet.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDemoSignIn() {
    setErrorMessage("");
    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: demoEmail,
        password: demoPassword,
      });

      if (error) {
        setErrorMessage("Incorrect details. Please try again.");
        return;
      }

      redirectHome();
    } catch {
      setErrorMessage("Incorrect details. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthSplitLayout>
      <section>
        <p className="text-eyebrow font-medium uppercase tracking-widest text-muted">
          Your next chapter
        </p>
        <h1 className="mt-3 text-h1 font-semibold text-ink">
          Good to see you.
        </h1>
        <p className="mt-2 text-body text-muted">
          Connect with the people behind the stories.
        </p>

        <form className="mt-8 space-y-5" noValidate onSubmit={handleSubmit}>
          <div className="space-y-2">
            <label
              className="text-meta font-medium text-ink"
              htmlFor="identifier"
            >
              Email or mobile number
            </label>
            <Input
              autoComplete="username"
              disabled={isSubmitting}
              id="identifier"
              name="identifier"
              onChange={(event) => setIdentifier(event.target.value)}
              placeholder="aditi.rao@studio.in"
              value={identifier}
            />
          </div>

          <div className="space-y-2">
            <label
              className="text-meta font-medium text-ink"
              htmlFor="password"
            >
              Password
            </label>
            <Input
              autoComplete="current-password"
              disabled={isSubmitting}
              id="password"
              name="password"
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              value={password}
            />
            <div className="flex justify-end">
              <Link
                className="text-meta text-muted underline-offset-4 hover:text-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                href="/forgot-password"
              >
                Forgot password?
              </Link>
            </div>
          </div>

          <Button className="w-full" disabled={isSubmitting} type="submit">
            {isSubmitting ? "Signing in…" : "Sign in to CineFile →"}
          </Button>
        </form>

        {errorMessage && (
          <p className="mt-3 text-meta text-ink" role="alert">
            {errorMessage}
          </p>
        )}

        <div className="my-6 flex items-center gap-3">
          <span aria-hidden="true" className="h-px flex-1 bg-line" />
          <p className="text-meta text-muted">or continue with</p>
          <span aria-hidden="true" className="h-px flex-1 bg-line" />
        </div>

        <Button
          className="w-full"
          disabled={isSubmitting}
          onClick={handleGoogleSignIn}
          type="button"
          variant="secondary"
        >
          Continue with Google
        </Button>

        <p className="mt-6 text-center text-meta text-muted">
          New to the industry network?{" "}
          <Link
            className="font-semibold text-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            href="/signup"
          >
            Create an account →
          </Link>
        </p>

        <div className="mt-5 text-center">
          <Button
            className="h-auto p-0 text-meta font-normal text-muted"
            disabled={isSubmitting || !demoEmail || !demoPassword}
            onClick={handleDemoSignIn}
            type="button"
            variant="link"
          >
            Demo as Aditi Rao
          </Button>
        </div>
      </section>
    </AuthSplitLayout>
  );
}
