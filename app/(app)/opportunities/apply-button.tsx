"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

type ApplyButtonProps = {
  jobId: string;
  initialApplied: boolean;
  canApply: boolean;
};

function getErrorMessage(result: unknown) {
  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof result.error === "string"
  ) {
    return result.error;
  }
  return "Something went wrong";
}

export default function ApplyButton({
  jobId,
  initialApplied,
  canApply,
}: ApplyButtonProps) {
  const [applied, setApplied] = useState(initialApplied);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function updateApplication(method: "POST" | "DELETE") {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch(`/api/v1/jobs/${jobId}/apply`, {
        method,
        ...(method === "POST"
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({}),
            }
          : {}),
      });
      const result: unknown = await response.json();

      if (!response.ok) {
        setErrorMessage(getErrorMessage(result));
        return;
      }
      setApplied(method === "POST");
    } catch {
      setErrorMessage("Something went wrong");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      {applied ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" disabled>
            Applied ✓
          </Button>
          <Button
            type="button"
            variant="link"
            size="sm"
            disabled={isLoading}
            onClick={() => updateApplication("DELETE")}
          >
            {isLoading ? "Withdrawing…" : "Withdraw"}
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          disabled={!canApply || isLoading}
          onClick={() => updateApplication("POST")}
          className="bg-accent text-accent-foreground hover:bg-accent/90 focus-visible:ring-accent"
        >
          {isLoading ? "Applying…" : "Apply with your profile →"}
        </Button>
      )}
      {errorMessage && (
        <p role="alert" className="text-meta text-ink">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
