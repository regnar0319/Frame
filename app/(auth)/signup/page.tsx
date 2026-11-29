"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import AuthSplitLayout from "@/components/features/AuthSplitLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { signupSchema } from "@/lib/validators/auth";

export default function SignupPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [isConfirmation, setIsConfirmation] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedbackMessage("");
    setIsConfirmation(false);

    const result = signupSchema.safeParse({ fullName, identifier, password });
    if (!identifier.includes("@")) {
      setFeedbackMessage("Enter a valid email address.");
      return;
    }

    if (!result.success) {
      setFeedbackMessage(
        result.error.issues[0]?.message ?? "Enter your account details.",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: result.data.identifier,
        password: result.data.password,
        options: { data: { full_name: result.data.fullName } },
      });

      if (error) {
        setFeedbackMessage(
          error.message === "User already registered"
            ? error.message
            : "Could not create your account. Please try again.",
        );
        return;
      }

      if (data.session) {
        router.push("/onboarding");
        router.refresh();
        return;
      }

      setIsConfirmation(true);
      setFeedbackMessage(
        "Check your email to confirm your account, then sign in.",
      );
    } catch {
      setFeedbackMessage("Could not create your account. Please try again.");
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
          Join the crew.
        </h1>
        <p className="mt-2 text-body text-muted">
          Create your profile and find the people behind the stories.
        </p>

        <form className="mt-8 space-y-5" noValidate onSubmit={handleSubmit}>
          <div className="space-y-2">
            <label
              className="text-meta font-medium text-ink"
              htmlFor="fullName"
            >
              Name
            </label>
            <Input
              autoComplete="name"
              disabled={isSubmitting}
              id="fullName"
              name="fullName"
              onChange={(event) => setFullName(event.target.value)}
              value={fullName}
            />
          </div>

          <div className="space-y-2">
            <label
              className="text-meta font-medium text-ink"
              htmlFor="identifier"
            >
              Email
            </label>
            <Input
              autoComplete="email"
              disabled={isSubmitting}
              id="identifier"
              name="identifier"
              onChange={(event) => setIdentifier(event.target.value)}
              type="email"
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
              autoComplete="new-password"
              disabled={isSubmitting}
              id="password"
              name="password"
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              value={password}
            />
            <p className="text-meta text-muted">At least 8 characters.</p>
          </div>

          <Button className="w-full" disabled={isSubmitting} type="submit">
            {isSubmitting ? "Creating account…" : "Create account →"}
          </Button>
        </form>

        {feedbackMessage && (
          <p
            className="mt-3 text-meta text-ink"
            role={isConfirmation ? "status" : "alert"}
          >
            {feedbackMessage}
          </p>
        )}

        <p className="mt-6 text-center text-meta text-muted">
          Already have an account?{" "}
          <Link
            className="font-semibold text-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            href="/login"
          >
            Sign in →
          </Link>
        </p>
      </section>
    </AuthSplitLayout>
  );
}
