"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { SwipeDeck } from "@/components/features/swipe/SwipeDeck";
import type {
  RecruiterSwipeItem,
  SwipeDeckItem,
  SwipeDirection,
} from "@/components/features/swipe/types";

interface RecruiterSwipeDeckProps {
  jobId: string;
  items: SwipeDeckItem[];
  listHref: string;
  viewerName?: string;
  viewerAvatarUrl?: string | null;
}

interface ApiRecruiterMatchCard {
  id: string;
  username: string;
  full_name: string;
  headline: string | null;
  primary_role: string | null;
  city: string | null;
  years_experience: number | null;
  availability: "available" | "available_from" | "busy" | null;
  is_verified: boolean | null;
  avatar_url: string | null;
  verifiedCreditsCount: number;
  matchScore: number;
  whyYouMatch: string[];
}

function formatAvailability(
  availability: ApiRecruiterMatchCard["availability"],
): string | null {
  if (availability === "available") return "Available";
  if (availability === "busy") return "Busy";
  if (availability === "available_from") return "Available soon";
  return null;
}

export function RecruiterSwipeDeck({
  jobId,
  items: initialItems,
  listHref,
  viewerName,
  viewerAvatarUrl,
}: RecruiterSwipeDeckProps) {
  const router = useRouter();
  const [deckItems, setDeckItems] = React.useState<SwipeDeckItem[]>(initialItems);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    const existingByProfileId = new Map<string, RecruiterSwipeItem>();
    for (const item of initialItems) {
      if (item.kind === "recruiter") {
        existingByProfileId.set(item.profileId, item);
      }
    }

    async function loadMatches() {
      try {
        const res = await fetch(
          `/api/v1/matches?role=recruiter&jobId=${encodeURIComponent(jobId)}&limit=20`,
          { cache: "no-store" },
        );
        if (!res.ok) {
          return;
        }
        const json = (await res.json().catch(() => null)) as {
          data?: { role?: string; cards?: ApiRecruiterMatchCard[] };
        } | null;

        const cards = json?.data?.cards;
        if (!active || !Array.isArray(cards)) {
          return;
        }

        const mapped: RecruiterSwipeItem[] = cards.map((card) => {
          const existing = existingByProfileId.get(card.id);
          const avail =
            existing?.availabilityLabel ?? formatAvailability(card.availability);
          const skills =
            existing?.skills ??
            [
              card.primary_role ?? card.headline,
              card.years_experience
                ? `${card.years_experience} yrs experience`
                : null,
              avail,
            ].filter((s): s is string => Boolean(s));

          return {
            kind: "recruiter",
            id: existing?.id ?? card.id,
            applicationId: existing?.applicationId ?? null,
            profileId: card.id,
            fullName: card.full_name,
            username: card.username ?? existing?.username ?? null,
            avatarUrl: card.avatar_url ?? existing?.avatarUrl ?? null,
            primaryCraft:
              card.primary_role ??
              card.headline ??
              existing?.primaryCraft ??
              "Crewline Professional",
            locationLabel: card.city ?? existing?.locationLabel ?? "India",
            availabilityLabel: avail,
            verifiedCreditsCount: card.verifiedCreditsCount,
            isVerified: Boolean(card.is_verified),
            topCredits: existing?.topCredits ?? [],
            skills,
            bio: existing?.bio ?? null,
            matchScore: card.matchScore,
            matchReasons: card.whyYouMatch.map((label, idx) => ({
              id: `${card.id}-reason-${idx}`,
              label,
            })),
            alreadyShortlisted: existing?.alreadyShortlisted ?? false,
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
  }, [initialItems, jobId]);

  async function handleSwipe(item: SwipeDeckItem, direction: SwipeDirection) {
    if (item.kind !== "recruiter") {
      return;
    }

    const swipeRes = await fetch("/api/v1/swipes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "talent",
        targetId: item.profileId,
        jobId,
        direction,
      }),
    });

    if (swipeRes.status === 401) {
      throw new Error("Please sign in to swipe on candidates.");
    }

    if (swipeRes.ok) {
      const swipeJson = (await swipeRes.json().catch(() => null)) as {
        data?: { matched?: boolean; conversationId?: string | null };
      } | null;
      router.refresh();
      return {
        matched: Boolean(swipeJson?.data?.matched),
        conversationId: swipeJson?.data?.conversationId ?? null,
      };
    }

    // Fallback while /api/v1/swipes is pending (404)
    if (swipeRes.status === 404) {
      if (!item.applicationId) {
        return;
      }

      if (direction === "right") {
        const response = await fetch(
          `/api/v1/jobs/${jobId}/applications/${item.applicationId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "shortlisted" }),
          },
        );

        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(payload?.error || "Could not shortlist candidate.");
        }

        router.refresh();
        return {
          matched: true,
          conversationId: null,
        };
      }

      if (direction === "left") {
        const response = await fetch(
          `/api/v1/jobs/${jobId}/applications/${item.applicationId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "rejected" }),
          },
        );

        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(
            payload?.error || "Could not update candidate status.",
          );
        }

        router.refresh();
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
        Loading matched crew candidates…
      </div>
    );
  }

  return (
    <SwipeDeck
      items={deckItems}
      mode="recruiter"
      headline="Your next crew member could be one swipe away."
      listHref={listHref}
      viewerName={viewerName}
      viewerAvatarUrl={viewerAvatarUrl}
      onSwipe={handleSwipe}
    />
  );
}
