"use client";

import * as React from "react";
import { formatPay } from "@/components/features/JobDetail";
import { SwipeDeck } from "@/components/features/swipe/SwipeDeck";
import type {
  SwipeDeckItem,
  SwipeDirection,
  TalentSwipeItem,
} from "@/components/features/swipe/types";
import type { Database } from "@/types/database";

interface OpportunitiesSwipeDeckProps {
  items: SwipeDeckItem[];
  listHref: string;
  isMock: boolean;
  viewerName?: string;
  viewerAvatarUrl?: string | null;
}

interface ApiTalentMatchCard {
  id: string;
  title: string;
  organizationName: string | null;
  department: string | null;
  payRange: { min: number | null; max: number | null };
  payUnit: Database["public"]["Enums"]["pay_unit"] | null;
  employmentType: Database["public"]["Enums"]["engagement_type"] | null;
  isInternship: boolean;
  isLocked: boolean;
  eligibility: {
    isEligible: boolean;
    currentCredits: number;
    requiredCredits: number;
  };
  matchScore: number;
  whyYouMatch: string[];
}

export function OpportunitiesSwipeDeck({
  items: initialItems,
  listHref,
  isMock,
  viewerName,
  viewerAvatarUrl,
}: OpportunitiesSwipeDeckProps) {
  const [deckItems, setDeckItems] = React.useState<SwipeDeckItem[]>(initialItems);
  const [loading, setLoading] = React.useState(!isMock);

  React.useEffect(() => {
    if (isMock) return;

    let active = true;
    const existingById = new Map<string, TalentSwipeItem>();
    for (const item of initialItems) {
      if (item.kind === "talent") {
        existingById.set(item.jobId, item);
      }
    }

    async function loadMatches() {
      try {
        const res = await fetch("/api/v1/matches?role=talent&limit=20", {
          cache: "no-store",
        });
        if (!res.ok) {
          return;
        }
        const json = (await res.json().catch(() => null)) as {
          data?: { role?: string; cards?: ApiTalentMatchCard[] };
        } | null;

        const cards = json?.data?.cards;
        if (!active || !Array.isArray(cards)) {
          return;
        }

        const mapped: TalentSwipeItem[] = cards.map((card) => {
          const existing = existingById.get(card.id);
          const locked = card.isLocked && !card.eligibility.isEligible;
          const payLabel =
            card.payRange.min !== null || card.payRange.max !== null
              ? formatPay({
                  compensation: card.isInternship ? "stipend" : "paid",
                  pay_min: card.payRange.min,
                  pay_max: card.payRange.max,
                  pay_unit: card.payUnit,
                })
              : (existing?.payLabel ?? "Pay not listed");

          return {
            kind: "talent",
            id: card.id,
            jobId: card.id,
            title: card.title,
            projectTitle: existing?.projectTitle ?? null,
            categoryLabel:
              existing?.categoryLabel ??
              card.department ??
              card.employmentType ??
              null,
            organizationName:
              card.organizationName ??
              existing?.organizationName ??
              "Production House",
            organizationSlug: existing?.organizationSlug ?? null,
            organizationVerified: existing?.organizationVerified ?? false,
            organizationOwnerId: existing?.organizationOwnerId ?? null,
            locationLabel: existing?.locationLabel ?? "India",
            durationLabel:
              card.employmentType?.replace("_", " ") ??
              existing?.durationLabel ??
              null,
            payLabel,
            skills: existing?.skills ?? (card.department ? [card.department] : []),
            description: existing?.description ?? null,
            matchScore: card.matchScore,
            matchReasons: card.whyYouMatch.map((label, idx) => ({
              id: `${card.id}-reason-${idx}`,
              label,
            })),
            eligibilityLock: locked
              ? {
                  locked: true,
                  completedCount: card.eligibility.currentCredits,
                  requiredCount: card.eligibility.requiredCredits,
                  message: `${card.eligibility.currentCredits}/${card.eligibility.requiredCredits} short films completed to unlock full-time jobs`,
                }
              : null,
            alreadyApplied: existing?.alreadyApplied ?? false,
          };
        });

        setDeckItems(mapped);
      } catch {
        // Keep initialItems fallback cleanly on network failure
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadMatches();
    return () => {
      active = false;
    };
  }, [initialItems, isMock]);

  async function handleSwipe(item: SwipeDeckItem, direction: SwipeDirection) {
    if (item.kind !== "talent" || isMock) {
      return;
    }

    const swipeRes = await fetch("/api/v1/swipes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "job",
        targetId: item.jobId,
        jobId: item.jobId,
        direction,
      }),
    });

    if (swipeRes.status === 401) {
      throw new Error("Please sign in to swipe on opportunities.");
    }

    if (swipeRes.ok) {
      const swipeJson = (await swipeRes.json().catch(() => null)) as {
        data?: { matched?: boolean; conversationId?: string | null };
      } | null;
      return {
        matched: Boolean(swipeJson?.data?.matched),
        conversationId: swipeJson?.data?.conversationId ?? null,
      };
    }

    // Fallback while /api/v1/swipes is pending (404)
    if (swipeRes.status === 404) {
      if (direction === "up") {
        const res = await fetch("/api/v1/bookmarks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetType: "job",
            targetId: item.jobId,
          }),
        });
        if (res.status === 401) {
          throw new Error("Please sign in to save opportunities.");
        }
        if (!res.ok) {
          const payload = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(payload?.error || "Could not save opportunity.");
        }
        return;
      }

      if (direction === "right" && !item.alreadyApplied) {
        const res = await fetch(`/api/v1/jobs/${item.jobId}/apply`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
        if (res.status === 401) {
          throw new Error("Please sign in to apply to opportunities.");
        }
        if (!res.ok && res.status !== 409) {
          const payload = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(payload?.error || "Could not submit application.");
        }
      }
      return;
    }

    const errJson = (await swipeRes.json().catch(() => null)) as {
      error?: string | { message?: string };
    } | null;
    const message =
      typeof errJson?.error === "string"
        ? errJson.error
        : errJson?.error?.message;
    throw new Error(message || "Could not record swipe.");
  }

  if (loading) {
    return (
      <div className="rounded-card border border-line bg-card p-10 text-center text-body text-muted">
        Loading your smart matches…
      </div>
    );
  }

  return (
    <SwipeDeck
      items={deckItems}
      mode="talent"
      headline="Your next credit could be one swipe away."
      listHref={listHref}
      viewerName={viewerName}
      viewerAvatarUrl={viewerAvatarUrl}
      onSwipe={handleSwipe}
    />
  );
}
