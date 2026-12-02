"use client";

import { useRouter } from "next/navigation";
import { SwipeDeck } from "@/components/features/swipe/SwipeDeck";
import type {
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

export function RecruiterSwipeDeck({
  jobId,
  items,
  listHref,
  viewerName,
  viewerAvatarUrl,
}: RecruiterSwipeDeckProps) {
  const router = useRouter();

  async function handleSwipe(item: SwipeDeckItem, direction: SwipeDirection) {
    if (item.kind !== "recruiter" || !item.applicationId) {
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
        throw new Error(payload?.error || "Could not update candidate status.");
      }

      router.refresh();
    }
  }

  return (
    <SwipeDeck
      items={items}
      mode="recruiter"
      headline="Your next crew member could be one swipe away."
      listHref={listHref}
      viewerName={viewerName}
      viewerAvatarUrl={viewerAvatarUrl}
      onSwipe={handleSwipe}
    />
  );
}
