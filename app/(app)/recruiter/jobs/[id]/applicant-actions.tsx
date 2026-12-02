"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Database } from "@/types/database";

const applicationStatuses = [
  "submitted",
  "reviewing",
  "shortlisted",
  "interviewing",
  "offered",
  "rejected",
] as const;

type ApplicationStatus = (typeof applicationStatuses)[number];
type UpdateBody = {
  status?: ApplicationStatus;
  interviewAt?: string | null;
  note?: string;
};
type ApiResponse = {
  data: { ok: true } | null;
  error: string | null;
};
type ApplicationNote = Pick<
  Database["public"]["Tables"]["application_notes"]["Row"],
  "id" | "application_id" | "author_id" | "body" | "created_at"
> & {
  profiles: Pick<
    Database["public"]["Tables"]["profiles"]["Row"],
    "full_name"
  > | null;
};
type ApplicantActionsProps = {
  jobId: string;
  applicationId: string;
  status: Database["public"]["Enums"]["application_status"] | null;
  interviewAt: string | null;
  notes: ApplicationNote[];
  currentUserId: string;
};

const statusLabels: Record<ApplicationStatus, string> = {
  submitted: "Submitted",
  reviewing: "Reviewing",
  shortlisted: "Shortlisted",
  interviewing: "Interviewing",
  offered: "Offered",
  rejected: "Not selected",
};

const fieldClassName =
  "w-full rounded-control border border-line bg-card px-3 py-2 text-body text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card aria-invalid:border-ink";

function toLocalDateTime(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

export default function ApplicantActions({
  jobId,
  applicationId,
  status,
  interviewAt,
  notes,
  currentUserId,
}: ApplicantActionsProps) {
  const router = useRouter();
  const [interviewValue, setInterviewValue] = useState(() =>
    toLocalDateTime(interviewAt),
  );
  const [noteValue, setNoteValue] = useState("");
  const [showInterview, setShowInterview] = useState(
    status === "interviewing",
  );
  const [confirmRejection, setConfirmRejection] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function saveChanges(body: UpdateBody) {
    setIsSaving(true);
    setSaved(false);
    setError(null);
    try {
      const response = await fetch(
        `/api/v1/jobs/${encodeURIComponent(jobId)}/applications/${encodeURIComponent(applicationId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const result: ApiResponse = await response.json();
      if (!response.ok || result.error) {
        setError(result.error ?? "Something went wrong");
        return false;
      }

      if (body.status === "interviewing") {
        setShowInterview(true);
      }
      setSaved(true);
      router.refresh();
      window.setTimeout(() => setSaved(false), 1800);
      return true;
    } catch {
      setError("Something went wrong");
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteNote(noteId: string) {
    setIsSaving(true);
    setSaved(false);
    setError(null);
    try {
      const response = await fetch(
        `/api/v1/jobs/${encodeURIComponent(jobId)}/applications/${encodeURIComponent(applicationId)}?noteId=${encodeURIComponent(noteId)}`,
        { method: "DELETE" },
      );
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

  async function addNote() {
    const note = noteValue.trim();
    if (!note) return;
    if (await saveChanges({ note })) {
      setNoteValue("");
    }
  }

  function handleStatusChange(value: string) {
    const nextStatus = applicationStatuses.find(
      (candidate) => candidate === value,
    );
    if (!nextStatus || nextStatus === status) return;
    if (nextStatus === "rejected") {
      setConfirmRejection(true);
      return;
    }
    void saveChanges({ status: nextStatus });
  }

  function saveInterview() {
    if (!interviewValue) {
      void saveChanges({ interviewAt: null });
      return;
    }
    const date = new Date(interviewValue);
    if (!Number.isFinite(date.getTime())) {
      setError("Enter a valid interview date and time.");
      return;
    }
    void saveChanges({ interviewAt: date.toISOString() });
  }

  return (
    <div className="space-y-4 border-t border-line pt-4">
      <div className="flex flex-wrap items-center gap-3">
        <label
          htmlFor={`application-status-${applicationId}`}
          className="text-meta font-medium text-ink"
        >
          Status
        </label>
        <select
          id={`application-status-${applicationId}`}
          value={status ?? ""}
          className={fieldClassName}
          disabled={isSaving}
          onChange={(event) => handleStatusChange(event.target.value)}
        >
          {!status && (
            <option value="" disabled>
              Status unavailable
            </option>
          )}
          {applicationStatuses.map((applicationStatus) => (
            <option key={applicationStatus} value={applicationStatus}>
              {statusLabels[applicationStatus]}
            </option>
          ))}
        </select>
        {saved && <span className="text-meta text-muted">Saved</span>}
      </div>

      {confirmRejection && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-meta text-ink">Mark as not selected?</p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isSaving}
            onClick={async () => {
              const success = await saveChanges({ status: "rejected" });
              if (success) setConfirmRejection(false);
            }}
          >
            Confirm
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isSaving}
            onClick={() => setConfirmRejection(false)}
          >
            Cancel
          </Button>
        </div>
      )}

      {showInterview ? (
        <div className="space-y-2">
          <label
            htmlFor={`interview-at-${applicationId}`}
            className="text-meta font-medium text-ink"
          >
            Interview
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              id={`interview-at-${applicationId}`}
              type="datetime-local"
              value={interviewValue}
              onChange={(event) => setInterviewValue(event.target.value)}
            />
            <Button
              type="button"
              variant="secondary"
              disabled={isSaving}
              onClick={saveInterview}
            >
              Save interview
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={isSaving || !interviewValue}
              onClick={() => setInterviewValue("")}
            >
              Clear
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setShowInterview(true)}
        >
          Schedule interview
        </Button>
      )}

      <section aria-label="Internal notes" className="space-y-3">
        <div>
          <h3 className="text-meta font-medium text-ink">Internal notes</h3>
          <p className="text-meta text-muted">
            Only your studio can see these.
          </p>
        </div>
        {notes.length > 0 && (
          <ul className="space-y-2">
            {notes.map((note) => {
              const date = note.created_at
                ? new Date(note.created_at)
                : null;
              const dateLabel =
                date && Number.isFinite(date.getTime())
                  ? new Intl.DateTimeFormat("en-IN", {
                      day: "numeric",
                      month: "short",
                    }).format(date)
                  : null;
              return (
                <li
                  key={note.id}
                  className="space-y-1 rounded-card border border-line bg-card p-3"
                >
                  <p className="whitespace-pre-wrap text-body text-ink">
                    {note.body}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-meta text-muted">
                    <span>{note.profiles?.full_name ?? "Studio member"}</span>
                    {dateLabel && <span>· {dateLabel}</span>}
                    {note.author_id === currentUserId && (
                      <button
                        type="button"
                        aria-label="Delete note"
                        disabled={isSaving}
                        className="underline disabled:opacity-50"
                        onClick={() => void deleteNote(note.id)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <label
          htmlFor={`internal-note-${applicationId}`}
          className="text-meta font-medium text-ink"
        >
          Add an internal note
        </label>
        <textarea
          id={`internal-note-${applicationId}`}
          value={noteValue}
          maxLength={1000}
          rows={3}
          className={fieldClassName}
          disabled={isSaving}
          onChange={(event) => setNoteValue(event.target.value)}
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={isSaving || !noteValue.trim()}
          onClick={() => void addNote()}
        >
          Add note
        </Button>
      </section>

      {error && (
        <p role="alert" className="text-meta text-ink">
          {error}
        </p>
      )}
    </div>
  );
}
