"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, CheckCircle2, AlertCircle } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

function getInitials(name: string): string {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export type PositionCardProps =
  | {
      kind: "confirmed";
      positionId: string;
      departmentName: string;
      title: string;
      profile: {
        id?: string;
        name: string;
        username?: string;
        avatar?: string | null;
      };
      className?: string;
    }
  | {
      kind: "open";
      departmentName: string;
      title: string;
      openCount: number;
      openPositionIds: string[];
      viewerAppliedPositionIds?: string[];
      isOwner?: boolean;
      isSignedIn?: boolean;
      onApplySuccess?: (positionId: string) => void;
      className?: string;
    };

export function PositionCard(props: PositionCardProps) {
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [localApplied, setLocalApplied] = React.useState(false);

  if (props.kind === "confirmed") {
    const { departmentName, title, profile, className } = props;
    const profileHref = profile.username ? `/${profile.username}` : undefined;

    return (
      <div
        data-testid="confirmed-position-card"
        className={cn(
          "flex flex-col justify-between gap-3 rounded-card border border-line bg-card p-4 text-ink sm:flex-row sm:items-center",
          className,
        )}
      >
        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
            {departmentName}
          </span>
          <span className="text-[14px] font-semibold text-ink">{title}</span>

          <div className="flex items-center gap-2.5 pt-1">
            <Avatar className="size-7 shrink-0">
              {profile.avatar && (
                <AvatarImage src={profile.avatar} alt={profile.name} />
              )}
              <AvatarFallback className="text-[10px] font-medium bg-pill">
                {getInitials(profile.name)}
              </AvatarFallback>
            </Avatar>

            <div className="flex flex-col">
              {profileHref ? (
                <Link
                  href={profileHref}
                  className="text-[13px] font-medium text-ink hover:underline outline-none focus-visible:ring-1 focus-visible:ring-ink rounded-control"
                >
                  {profile.name}
                </Link>
              ) : (
                <span className="text-[13px] font-medium text-ink">{profile.name}</span>
              )}
              {profile.username && (
                <span className="text-[10.5px] text-muted">@{profile.username}</span>
              )}
            </div>
          </div>
        </div>

        <div className="shrink-0 self-start sm:self-center">
          <span className="inline-flex items-center gap-1 rounded-pill bg-pill px-2.5 py-1 text-[11px] font-medium text-ink">
            <Check className="size-3 text-ink" aria-hidden="true" />
            Confirmed
          </span>
        </div>
      </div>
    );
  }

  // Open Position Group Variant
  const {
    departmentName,
    title,
    openCount,
    openPositionIds,
    viewerAppliedPositionIds = [],
    isOwner = false,
    isSignedIn = false,
    onApplySuccess,
    className,
  } = props;

  // Group is treated as applied if any ID in openPositionIds exists in viewerAppliedPositionIds
  const alreadyApplied =
    localApplied ||
    openPositionIds.some((id) => viewerAppliedPositionIds.includes(id));

  const targetPositionId = openPositionIds[0];

  async function handleApply(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || !targetPositionId) return;

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/v1/positions/${targetPositionId}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: message.trim() || undefined }),
      });

      const json = (await res.json().catch(() => null)) as {
        data: unknown;
        error: string | null;
      } | null;

      if (!res.ok) {
        if (res.status === 409) {
          // Already applied or role conflict
          setLocalApplied(true);
          setError(json?.error || "You've already applied for this role.");
        } else {
          setError(json?.error || "Could not submit application. Please try again.");
        }
        return;
      }

      setLocalApplied(true);
      setDialogOpen(false);
      setMessage("");
      onApplySuccess?.(targetPositionId);
    } catch {
      setError("An unexpected network error occurred.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div
        data-testid="open-position-card"
        className={cn(
          "flex flex-col justify-between gap-3 rounded-card border border-line bg-card p-4 text-ink sm:flex-row sm:items-center",
          className,
        )}
      >
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
            {departmentName}
          </span>
          <span className="text-[14px] font-semibold text-ink">{title}</span>
          <span className="text-[12px] text-muted">
            {openCount} {openCount === 1 ? "open position" : "open positions"}
          </span>
        </div>

        <div className="shrink-0 self-start sm:self-center">
          {isOwner ? (
            <span className="inline-flex items-center rounded-control bg-pill px-3 py-1.5 text-[12px] font-medium text-muted">
              Your project
            </span>
          ) : alreadyApplied ? (
            <span className="inline-flex items-center gap-1.5 rounded-control bg-pill px-3 py-1.5 text-[12px] font-medium text-muted">
              <CheckCircle2 className="size-3.5 text-ink" aria-hidden="true" />
              Application submitted
            </span>
          ) : !isSignedIn ? (
            <Button asChild variant="secondary" size="sm" className="h-8 px-3 text-[12px]">
              <Link href="/login">Sign in to apply</Link>
            </Button>
          ) : (
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={() => {
                setError(null);
                setDialogOpen(true);
              }}
              className="h-8 px-3 text-[12px]"
            >
              Apply to collaborate
              <ArrowRight className="size-3.5 ml-1" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>

      {/* Application Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Apply for {title}</DialogTitle>
            <DialogDescription>
              {departmentName} · {openCount} {openCount === 1 ? "open slot" : "open slots"} available
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleApply} className="flex flex-col gap-4 pt-2">
            {error && (
              <div className="flex items-start gap-2 rounded-control border border-line bg-canvas p-3 text-[12px] text-muted">
                <AlertCircle className="size-4 shrink-0 text-ink mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="application-note" className="text-[12px] font-medium text-ink">
                Note for the producer (optional)
              </label>
              <textarea
                id="application-note"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share a quick note about your experience or why you'd like to collaborate..."
                rows={4}
                maxLength={1000}
                className="w-full resize-none rounded-control border border-line bg-canvas p-3 text-[13px] text-ink outline-none transition-colors placeholder:text-muted focus-visible:ring-2 focus-visible:ring-ink"
              />
              <span className="text-right text-[10.5px] text-muted">
                {message.length}/1000
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setDialogOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="default"
                size="sm"
                disabled={submitting}
              >
                {submitting ? "Submitting..." : "Submit application"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
