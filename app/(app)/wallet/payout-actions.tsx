"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

type PayoutActionsProps = {
  id: string;
  status: string;
  payoutType: "daily_wage" | "post_project";
  viewerRole: "crew" | "payer";
  totalLabel: string;
  otherPartyName: string;
  contextLabel: string;
};

type PayoutStatus = "approved" | "paid" | "released";

function getApiError(value: unknown) {
  if (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof value.error === "string"
  ) {
    return value.error;
  }
  return "Something went wrong";
}

export function PayoutActions({
  id,
  status,
  payoutType,
  viewerRole,
  totalLabel,
  otherPartyName,
  contextLabel,
}: PayoutActionsProps) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (viewerRole === "crew" || status === "paid" || status === "released") {
    return null;
  }

  let nextStatus: PayoutStatus | null = null;
  if (payoutType === "daily_wage" && status === "logged") {
    nextStatus = "approved";
  } else if (payoutType === "daily_wage" && status === "approved") {
    nextStatus = "paid";
  } else if (payoutType === "post_project" && status === "pending") {
    nextStatus = "released";
  }

  if (!nextStatus) {
    return null;
  }

  const actionLabel =
    nextStatus === "approved"
      ? "Approve"
      : nextStatus === "paid"
        ? "Mark paid"
        : "Release payment";
  const needsConfirmation = nextStatus !== "approved";
  const focusRing =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

  async function updateStatus() {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/v1/wallet/payouts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        setError(getApiError(result));
        return;
      }
      setConfirming(false);
      router.refresh();
    } catch {
      setError("Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  function beginAction() {
    setError(null);
    if (needsConfirmation) {
      setConfirming(true);
      return;
    }
    void updateStatus();
  }

  const confirmText =
    nextStatus === "paid"
      ? `Confirm: you've paid ${otherPartyName} ${totalLabel} outside Crewline?`
      : `Confirm: release ${totalLabel} to ${otherPartyName}? Crewline records this; it doesn't move money.`;

  return (
    <div className="space-y-2">
      {confirming && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <p className="mr-auto text-meta text-muted">{confirmText}</p>
          <Button
            aria-label={`Confirm ${actionLabel.toLowerCase()} for ${contextLabel}`}
            className={`bg-accent text-accent-foreground ${focusRing}`}
            disabled={saving}
            onClick={() => void updateStatus()}
            type="button"
          >
            {saving ? "Saving…" : "Confirm"}
          </Button>
          <Button
            aria-label={`Cancel ${actionLabel.toLowerCase()} for ${contextLabel}`}
            className={`border border-line bg-card text-ink ${focusRing}`}
            disabled={saving}
            onClick={() => setConfirming(false)}
            type="button"
            variant="secondary"
          >
            Cancel
          </Button>
        </div>
      )}
      {!confirming && (
        <Button
          aria-label={`${actionLabel} ${contextLabel} for ${otherPartyName}`}
          className={
            nextStatus === "paid"
              ? `border border-line bg-card text-ink ${focusRing}`
              : `bg-accent text-accent-foreground ${focusRing}`
          }
          disabled={saving}
          onClick={beginAction}
          type="button"
          variant={nextStatus === "paid" ? "secondary" : "default"}
        >
          {saving ? "Saving…" : actionLabel}
        </Button>
      )}
      {error && (
        <p className="text-right text-meta text-muted" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
