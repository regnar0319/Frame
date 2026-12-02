"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Lock,
  MapPin,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import VerifiedProductionHouseBadge from "@/components/features/VerifiedProductionHouseBadge";
import { MatchModal } from "@/components/features/swipe/MatchModal";
import type { MatchResult } from "@/components/features/swipe/types";

export interface SavedRoleItem {
  id: string;
  title: string;
  organizationName: string;
  organizationSlug: string | null;
  organizationVerified: boolean;
  departmentName: string | null;
  locationLabel: string;
  payLabel: string;
  matchScore: number;
  isLocked: boolean;
  lockMessage: string | null;
}

interface SavedRolesListProps {
  initialRoles: SavedRoleItem[];
  viewerName: string;
  viewerAvatarUrl: string | null;
}

export function SavedRolesList({
  initialRoles,
  viewerName,
  viewerAvatarUrl,
}: SavedRolesListProps) {
  const router = useRouter();
  const [roles, setRoles] = React.useState<SavedRoleItem[]>(initialRoles);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [matchResult, setMatchResult] = React.useState<MatchResult | null>(null);

  async function handleAction(role: SavedRoleItem, direction: "left" | "right") {
    if (busyId) return;
    if (direction === "right" && role.isLocked) return;

    setBusyId(role.id);
    setError(null);

    try {
      const response = await fetch("/api/v1/swipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "job",
          targetId: role.id,
          jobId: role.id,
          direction,
        }),
      });

      const json = (await response.json().catch(() => null)) as {
        data?: { matched?: boolean; conversationId?: string | null };
        error?: { message?: string } | string;
      } | null;

      if (!response.ok) {
        const message =
          typeof json?.error === "string"
            ? json.error
            : json?.error?.message;
        setError(message || "Could not update saved role.");
        return;
      }

      setRoles((prev) => prev.filter((item) => item.id !== role.id));

      if (direction === "right" && json?.data?.matched) {
        setMatchResult({
          matched: true,
          conversationId: json.data.conversationId ?? null,
          partyName: role.organizationName,
          roleTitle: role.title,
          matchScore: role.matchScore,
        });
      }

      router.refresh();
    } catch {
      setError("Network error while updating saved role.");
    } finally {
      setBusyId(null);
    }
  }

  if (roles.length === 0) {
    return (
      <>
        <div className="flex flex-col items-center justify-center gap-3 rounded-card border border-line bg-card p-12 text-center text-ink">
          <span className="flex size-12 items-center justify-center rounded-pill bg-pill text-accent">
            <Bookmark className="size-6" aria-hidden="true" />
          </span>
          <h2 className="text-title font-semibold text-ink">
            No saved roles yet
          </h2>
          <p className="max-w-sm text-body text-muted">
            Swipe up (↑) on opportunities in Smart Matching to save them here for
            later review.
          </p>
          <Button
            asChild
            className="mt-2 rounded-control bg-accent text-accent-foreground hover:bg-accent/90 focus-visible:ring-accent"
          >
            <Link href="/opportunities?view=swipe">
              <Sparkles className="mr-1.5 size-4" aria-hidden="true" />
              Discover roles in Swipe mode
            </Link>
          </Button>
        </div>

        <MatchModal
          open={matchResult !== null}
          match={matchResult}
          viewerName={viewerName}
          viewerAvatarUrl={viewerAvatarUrl}
          onClose={() => setMatchResult(null)}
        />
      </>
    );
  }

  return (
    <>
      {error && (
        <p role="alert" className="text-meta font-medium text-accent">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {roles.map((role) => {
          const isBusy = busyId === role.id;
          return (
            <article
              key={role.id}
              className="flex flex-col justify-between gap-4 rounded-card border border-line bg-card p-5 text-ink"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-pill bg-pill px-2.5 py-0.5 text-eyebrow font-semibold uppercase tracking-widest text-ink">
                    {role.departmentName ?? "Production Role"}
                  </span>
                  <span className="rounded-pill bg-accent px-2.5 py-0.5 text-eyebrow font-semibold uppercase tracking-widest text-accent-foreground">
                    {role.matchScore}% MATCH
                  </span>
                </div>

                <div className="space-y-1">
                  <Link
                    href={`/opportunities?tab=saved&job=${role.id}`}
                    className="text-title font-semibold text-ink hover:text-accent hover:underline outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-control"
                  >
                    {role.title}
                  </Link>
                  <div className="flex flex-wrap items-center gap-2 text-meta text-muted">
                    {role.organizationSlug ? (
                      <Link
                        href={`/organizations/${role.organizationSlug}`}
                        className="font-medium text-ink hover:text-accent hover:underline outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-control"
                      >
                        {role.organizationName}
                      </Link>
                    ) : (
                      <span className="font-medium text-ink">
                        {role.organizationName}
                      </span>
                    )}
                    {role.organizationVerified && (
                      <VerifiedProductionHouseBadge />
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-meta text-muted">
                  <span className="inline-flex items-center gap-1 text-ink">
                    <MapPin className="size-3.5 text-muted" aria-hidden="true" />
                    {role.locationLabel}
                  </span>
                  <span className="font-semibold text-ink">
                    {role.payLabel}
                  </span>
                </div>

                {role.isLocked && role.lockMessage && (
                  <div className="flex items-start gap-2 rounded-control border border-line bg-pill p-3 text-meta text-ink">
                    <Lock
                      className="mt-0.5 size-4 shrink-0 text-accent"
                      aria-hidden="true"
                    />
                    <span className="text-muted">{role.lockMessage}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-line pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isBusy}
                  onClick={() => void handleAction(role, "left")}
                  className="rounded-control border-line bg-card text-ink hover:bg-pill focus-visible:ring-accent"
                >
                  <ArrowLeft className="mr-1.5 size-3.5" aria-hidden="true" />
                  Remove
                </Button>

                <Button
                  type="button"
                  disabled={isBusy || role.isLocked}
                  aria-disabled={role.isLocked}
                  onClick={() => void handleAction(role, "right")}
                  className="rounded-control bg-accent text-accent-foreground hover:bg-accent/90 focus-visible:ring-accent"
                >
                  {role.isLocked ? (
                    <>
                      <Lock className="mr-1.5 size-3.5" aria-hidden="true" />
                      Locked
                    </>
                  ) : (
                    <>
                      <span>Apply</span>
                      <ArrowRight className="ml-1.5 size-3.5" aria-hidden="true" />
                    </>
                  )}
                </Button>
              </div>
            </article>
          );
        })}
      </div>

      <MatchModal
        open={matchResult !== null}
        match={matchResult}
        viewerName={viewerName}
        viewerAvatarUrl={viewerAvatarUrl}
        onClose={() => setMatchResult(null)}
      />
    </>
  );
}
