"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { Database } from "@/types/database";

type JobStatus = Database["public"]["Enums"]["job_status"];
type JobStatusControlProps = {
  jobId: string;
  currentStatus: JobStatus | null;
};
type ApiResponse = {
  data: { ok: true } | null;
  error: string | null;
};
type StatusAction = {
  status: JobStatus;
  label: string;
};

function actionsForStatus(status: JobStatus | null): StatusAction[] {
  if (status === "draft") {
    return [{ status: "open", label: "Publish" }];
  }
  if (status === "open") {
    return [
      { status: "closed", label: "Close" },
      { status: "filled", label: "Mark as filled" },
    ];
  }
  if (status === "closed" || status === "filled") {
    return [{ status: "open", label: "Reopen" }];
  }
  return [];
}

export default function JobStatusControl({
  jobId,
  currentStatus,
}: JobStatusControlProps) {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const actions = actionsForStatus(currentStatus);

  async function updateStatus(status: JobStatus) {
    setIsSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/v1/jobs/${encodeURIComponent(jobId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result: ApiResponse = await response.json();
      if (!response.ok || result.error) {
        setError(result.error ?? "Something went wrong");
        return;
      }
      router.refresh();
    } catch {
      setError("Something went wrong");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => (
          <Button
            key={action.status}
            type="button"
            variant="secondary"
            disabled={isSaving}
            onClick={() => void updateStatus(action.status)}
          >
            {action.label}
          </Button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-meta text-ink">
          {error}
        </p>
      )}
    </div>
  );
}
