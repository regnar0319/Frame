"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { RatingStars } from "@/components/features/RatingStars";

interface ReviewFormProps {
  organizationId: string;
  onSuccess?: () => void;
}

export function ReviewForm({ organizationId, onSuccess }: ReviewFormProps) {
  const router = useRouter();
  const [communicationRating, setCommunicationRating] = React.useState(0);
  const [paymentRating, setPaymentRating] = React.useState(0);
  const [environmentRating, setEnvironmentRating] = React.useState(0);
  const [comment, setComment] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submitted, setSubmitted] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    if (
      communicationRating < 1 ||
      paymentRating < 1 ||
      environmentRating < 1
    ) {
      setError(
        "Please select a rating from 1 to 5 stars for all three categories.",
      );
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/v1/org-reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organization_id: organizationId,
          communication_rating: communicationRating,
          payment_rating: paymentRating,
          environment_rating: environmentRating,
          comment: comment.trim() || undefined,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        data: unknown;
        error: string | null;
      } | null;

      if (!response.ok) {
        if (response.status === 401) {
          setError("Please sign in to submit a review.");
        } else if (response.status === 409) {
          setError(
            payload?.error || "You have already reviewed this organization.",
          );
        } else {
          setError(
            payload?.error || "Could not submit review. Please try again.",
          );
        }
        return;
      }

      setSubmitted(true);
      setComment("");
      onSuccess?.();
      router.refresh();
    } catch {
      setError("Network error while submitting your review. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="rounded-card border border-line bg-card p-6 text-ink">
        <p className="text-body font-semibold text-ink">
          Thank you for sharing your review.
        </p>
        <p className="mt-1 text-meta text-muted">
          Your feedback helps crew members make informed decisions.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-card border border-line bg-card p-6 text-ink"
    >
      <div className="space-y-1">
        <h3 className="text-title font-semibold text-ink">
          Leave a crew review
        </h3>
        <p className="text-meta text-muted">
          Rate your experience working with this production house.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <span className="text-meta font-medium text-ink">Communication</span>
          <RatingStars
            label="Communication rating"
            value={communicationRating}
            onChange={setCommunicationRating}
            disabled={submitting}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-meta font-medium text-ink">
            Payment reliability
          </span>
          <RatingStars
            label="Payment reliability rating"
            value={paymentRating}
            onChange={setPaymentRating}
            disabled={submitting}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-meta font-medium text-ink">
            Set environment
          </span>
          <RatingStars
            label="Set environment rating"
            value={environmentRating}
            onChange={setEnvironmentRating}
            disabled={submitting}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="org-review-comment"
          className="block text-meta font-medium text-ink"
        >
          Review notes <span className="text-muted">(optional)</span>
        </label>
        <textarea
          id="org-review-comment"
          rows={3}
          maxLength={2000}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          disabled={submitting}
          placeholder="Share what it was like collaborating on set, communication clarity, or payment timelines..."
          className="w-full rounded-control border border-line bg-canvas px-3 py-2 text-body text-ink placeholder:text-muted outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
        />
        <p className="text-meta text-muted text-right">
          {comment.length} / 2000
        </p>
      </div>

      {error && (
        <p role="alert" className="text-meta font-medium text-accent">
          {error}
        </p>
      )}

      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={submitting}
          className="rounded-control bg-accent text-accent-foreground hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent"
        >
          {submitting ? "Submitting..." : "Submit review"}
        </Button>
      </div>
    </form>
  );
}
