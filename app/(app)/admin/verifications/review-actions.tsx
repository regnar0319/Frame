"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";

const reviewSchema = z.object({
  status: z.enum(["verified", "rejected"]),
  reason: z.string().max(500).optional(),
});
const responseSchema = z.object({
  data: z.unknown().nullable(),
  error: z.string().nullable(),
});

type ReviewActionsProps = {
  requestId: string;
};

export default function ReviewActions({ requestId }: ReviewActionsProps) {
  const router = useRouter();
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function submitReview(status: "verified" | "rejected") {
    setErrorMessage(null);
    const validation = reviewSchema.safeParse({
      status,
      reason: status === "rejected" ? reason : undefined,
    });

    if (!validation.success) {
      setErrorMessage(validation.error.issues[0]?.message ?? "Invalid request.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(
        `/api/v1/admin/verifications/${requestId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(validation.data),
        },
      );
      const payload: unknown = await response.json();
      const parsedResponse = responseSchema.safeParse(payload);

      if (!parsedResponse.success) {
        setErrorMessage("Could not update this request. Please try again.");
        return;
      }
      if (!response.ok) {
        setErrorMessage(
          parsedResponse.data.error ??
            "Could not update this request. Please try again.",
        );
        return;
      }

      router.refresh();
    } catch {
      setErrorMessage("Could not update this request. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3 border-t border-line pt-4">
      {!showRejectForm ? (
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={saving}
            onClick={() => submitReview("verified")}
            type="button"
          >
            Approve
          </Button>
          <Button
            disabled={saving}
            onClick={() => {
              setErrorMessage(null);
              setShowRejectForm(true);
            }}
            type="button"
            variant="secondary"
          >
            Reject
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <label
            className="block space-y-2 text-body font-medium text-ink"
            htmlFor={`rejection-reason-${requestId}`}
          >
            <span>Rejection reason (optional)</span>
            <textarea
              className="min-h-24 w-full rounded-control border border-line bg-card p-3 text-body text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              id={`rejection-reason-${requestId}`}
              maxLength={500}
              onChange={(event) => setReason(event.target.value)}
              value={reason}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={saving}
              onClick={() => submitReview("rejected")}
              type="button"
              variant="secondary"
            >
              {saving ? "Saving…" : "Confirm rejection"}
            </Button>
            <Button
              disabled={saving}
              onClick={() => setShowRejectForm(false)}
              type="button"
              variant="ghost"
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
      {errorMessage && (
        <p className="text-body text-ink" role="alert">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
