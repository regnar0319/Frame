"use client";

import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";

type ApplyButtonProps = {
  jobId: string;
  initialApplied: boolean;
  canApply: boolean;
};

type JobEligibility = {
  isLocked: boolean;
  verifiedCredits: number;
};

const JobEligibilityContext = createContext<JobEligibility>({
  isLocked: false,
  verifiedCredits: 0,
});

export function JobEligibilityProvider({
  children,
  isLocked,
  verifiedCredits,
}: JobEligibility & { children: ReactNode }) {
  return (
    <JobEligibilityContext.Provider value={{ isLocked, verifiedCredits }}>
      {children}
    </JobEligibilityContext.Provider>
  );
}

type EligibilityLockError = {
  message: string;
  currentCount: number;
  requiredCount: number;
};

function getEligibilityLockError(result: unknown): EligibilityLockError | null {
  if (
    typeof result !== "object" ||
    result === null ||
    !("error" in result) ||
    typeof result.error !== "object" ||
    result.error === null ||
    !("code" in result.error) ||
    result.error.code !== "ELIGIBILITY_LOCKED" ||
    !("message" in result.error) ||
    typeof result.error.message !== "string" ||
    !("currentCount" in result.error) ||
    typeof result.error.currentCount !== "number" ||
    !("requiredCount" in result.error) ||
    typeof result.error.requiredCount !== "number"
  ) {
    return null;
  }

  return {
    message: result.error.message,
    currentCount: result.error.currentCount,
    requiredCount: result.error.requiredCount,
  };
}

function getErrorMessage(result: unknown) {
  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof result.error === "string"
  ) {
    return result.error;
  }
  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof result.error === "object" &&
    result.error !== null &&
    "message" in result.error &&
    typeof result.error.message === "string"
  ) {
    return result.error.message;
  }
  return "Something went wrong";
}

export default function ApplyButton({
  jobId,
  initialApplied,
  canApply,
}: ApplyButtonProps) {
  const { isLocked, verifiedCredits: initialVerifiedCredits } =
    useContext(JobEligibilityContext);
  const [applied, setApplied] = useState(initialApplied);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [verifiedCredits, setVerifiedCredits] = useState(
    initialVerifiedCredits,
  );
  const requiredCredits = 5;
  const eligibilityLocked =
    isLocked && verifiedCredits < requiredCredits;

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
        const eligibilityError =
          response.status === 403 ? getEligibilityLockError(result) : null;
        if (eligibilityError) {
          setVerifiedCredits(eligibilityError.currentCount);
          setErrorMessage(
            `${eligibilityError.message} (${eligibilityError.currentCount} of ${eligibilityError.requiredCount}).`,
          );
        } else {
          setErrorMessage(getErrorMessage(result));
        }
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
        <>
          {isLocked && (
            <div className="space-y-1">
              <p className="text-meta text-muted">
                {Math.min(verifiedCredits, requiredCredits)}/{requiredCredits}{" "}
                verified project credits to unlock full-time jobs
              </p>
              <div
                aria-label={`${Math.min(verifiedCredits, requiredCredits)} of ${requiredCredits} verified project credits`}
                aria-valuemax={requiredCredits}
                aria-valuemin={0}
                aria-valuenow={Math.min(verifiedCredits, requiredCredits)}
                className="h-1.5 overflow-hidden rounded-pill bg-pill"
                role="progressbar"
              >
                <div
                  className="h-full rounded-pill bg-accent"
                  style={{
                    width: `${(Math.min(verifiedCredits, requiredCredits) / requiredCredits) * 100}%`,
                  }}
                />
              </div>
            </div>
          )}
          <Button
            type="button"
            disabled={!canApply || isLoading || eligibilityLocked}
            onClick={() => updateApplication("POST")}
            className="bg-accent text-accent-foreground hover:bg-accent/90 focus-visible:ring-accent"
          >
            {isLoading ? "Applying…" : "Apply with your profile →"}
          </Button>
        </>
      )}
      {errorMessage && (
        <p role="alert" className="text-meta text-ink">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
