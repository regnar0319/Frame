"use client";

import { SwipeDeck } from "@/components/features/swipe/SwipeDeck";
import type {
  SwipeDeckItem,
  SwipeDirection,
} from "@/components/features/swipe/types";

interface OpportunitiesSwipeDeckProps {
  items: SwipeDeckItem[];
  listHref: string;
  isMock: boolean;
  viewerName?: string;
  viewerAvatarUrl?: string | null;
}

export function OpportunitiesSwipeDeck({
  items,
  listHref,
  isMock,
  viewerName,
  viewerAvatarUrl,
}: OpportunitiesSwipeDeckProps) {
  async function handleSwipe(item: SwipeDeckItem, direction: SwipeDirection) {
    if (item.kind !== "talent" || isMock) {
      return;
    }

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
  }

  return (
    <SwipeDeck
      items={items}
      mode="talent"
      headline="Your next credit could be one swipe away."
      listHref={listHref}
      viewerName={viewerName}
      viewerAvatarUrl={viewerAvatarUrl}
      onSwipe={handleSwipe}
    />
  );
}
