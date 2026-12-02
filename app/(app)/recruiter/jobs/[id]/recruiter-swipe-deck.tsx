"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SwipeDeck } from "@/components/features/swipe/SwipeDeck";
import type {
  RecruiterSwipeItem,
  SwipeDeckItem,
  SwipeDirection,
} from "@/components/features/swipe/types";

type MatchBucket = "discover" | "saved" | "shortlisted" | "rejected";
type ViewMode = "list" | "swipe";

const matchBuckets: { value: MatchBucket; label: string }[] = [
  { value: "discover", label: "New" },
  { value: "saved", label: "Saved" },
  { value: "shortlisted", label: "Shortlisted" },
  { value: "rejected", label: "Rejected" },
];

interface RecruiterSwipeDeckProps {
  jobId: string;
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

interface MatchesResponse {
  data?: {
    role?: string;
    cards?: ApiRecruiterMatchCard[];
    totalCount?: number;
  };
  error?: string | { message?: string };
}

type MatchCounts = Record<MatchBucket, number | null>;
type CountFailures = Record<MatchBucket, boolean>;

const emptyCounts: MatchCounts = {
  discover: null,
  saved: null,
  shortlisted: null,
  rejected: null,
};

const noCountFailures: CountFailures = {
  discover: false,
  saved: false,
  shortlisted: false,
  rejected: false,
};

function formatAvailability(
  availability: ApiRecruiterMatchCard["availability"],
): string | null {
  if (availability === "available") return "Available";
  if (availability === "busy") return "Busy";
  if (availability === "available_from") return "Available soon";
  return null;
}

function toSwipeItem(card: ApiRecruiterMatchCard): RecruiterSwipeItem {
  const availability = formatAvailability(card.availability);
  const skills = [
    card.primary_role ?? card.headline,
    card.years_experience
      ? `${card.years_experience} yrs experience`
      : null,
    availability,
  ].filter((value): value is string => Boolean(value));

  return {
    kind: "recruiter",
    id: card.id,
    applicationId: null,
    profileId: card.id,
    fullName: card.full_name,
    username: card.username,
    avatarUrl: card.avatar_url,
    primaryCraft: card.primary_role ?? card.headline ?? "CineFile Professional",
    locationLabel: card.city ?? "India",
    availabilityLabel: availability,
    verifiedCreditsCount: card.verifiedCreditsCount,
    isVerified: Boolean(card.is_verified),
    topCredits: [],
    skills,
    bio: null,
    matchScore: card.matchScore,
    matchReasons: card.whyYouMatch.map((label, index) => ({
      id: `${card.id}-reason-${index}`,
      label,
    })),
    alreadyShortlisted: false,
  };
}

async function loadBucketMatches(
  jobId: string,
  bucket: MatchBucket,
  limit: number,
  signal?: AbortSignal,
): Promise<{ cards: ApiRecruiterMatchCard[]; totalCount: number }> {
  const params = new URLSearchParams({
    role: "recruiter",
    jobId,
    bucket,
    limit: String(limit),
  });
  const response = await fetch(`/api/v1/matches?${params.toString()}`, {
    cache: "no-store",
    signal,
  });
  const payload = (await response.json().catch(() => null)) as
    | MatchesResponse
    | null;

  if (!response.ok) {
    const message =
      typeof payload?.error === "string"
        ? payload.error
        : payload?.error?.message;
    throw new Error(message || "Could not load candidate matches.");
  }
  if (
    payload?.data?.role !== "recruiter" ||
    !Array.isArray(payload.data.cards) ||
    typeof payload.data.totalCount !== "number" ||
    !Number.isInteger(payload.data.totalCount) ||
    payload.data.totalCount < 0
  ) {
    throw new Error("The matches response was invalid.");
  }
  return {
    cards: payload.data.cards,
    totalCount: payload.data.totalCount,
  };
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Could not load candidate matches.";
}

export function RecruiterSwipeDeck({ jobId }: RecruiterSwipeDeckProps) {
  const router = useRouter();
  const [activeBucket, setActiveBucket] =
    React.useState<MatchBucket>("discover");
  const [viewMode, setViewMode] = React.useState<ViewMode>("list");
  const [cards, setCards] = React.useState<ApiRecruiterMatchCard[]>([]);
  const [counts, setCounts] = React.useState<MatchCounts>(emptyCounts);
  const [countFailures, setCountFailures] =
    React.useState<CountFailures>(noCountFailures);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [retryVersion, setRetryVersion] = React.useState(0);

  React.useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadBuckets() {
      const listRequest = loadBucketMatches(
        jobId,
        activeBucket,
        50,
        controller.signal,
      )
        .then((result) => ({ ok: true as const, result }))
        .catch((loadError: unknown) => ({ ok: false as const, loadError }));
      const countRequest = Promise.all(
        matchBuckets.map(async ({ value }) => {
          try {
            const result = await loadBucketMatches(
              jobId,
              value,
              1,
              controller.signal,
            );
            return {
              bucket: value,
              totalCount: result.totalCount,
              failed: false,
            };
          } catch {
            return { bucket: value, totalCount: null, failed: true };
          }
        }),
      );
      const [listResult, countResults] = await Promise.all([
        listRequest,
        countRequest,
      ]);
      if (!active) return;

      setCounts((current) => {
        const next = { ...current };
        for (const result of countResults) {
          next[result.bucket] = result.totalCount;
        }
        if (listResult.ok) {
          next[activeBucket] = listResult.result.totalCount;
        }
        return next;
      });
      setCountFailures((current) => {
        const next = { ...current };
        for (const result of countResults) {
          next[result.bucket] = result.failed;
        }
        if (listResult.ok) {
          next[activeBucket] = false;
        }
        return next;
      });
      if (listResult.ok) {
        setCards(listResult.result.cards);
        setError(null);
      } else {
        setError(getErrorMessage(listResult.loadError));
      }
      setLoading(false);
    }

    void loadBuckets();
    return () => {
      active = false;
      controller.abort();
    };
  }, [activeBucket, jobId, retryVersion]);

  const refreshCounts = React.useCallback(async () => {
    const results = await Promise.all(
      matchBuckets.map(async ({ value }) => {
        try {
          const result = await loadBucketMatches(jobId, value, 1);
          return {
            bucket: value,
            totalCount: result.totalCount,
            failed: false,
          };
        } catch {
          return { bucket: value, totalCount: null, failed: true };
        }
      }),
    );
    setCounts((current) => {
      const next = { ...current };
      for (const result of results) {
        next[result.bucket] = result.totalCount;
      }
      return next;
    });
    setCountFailures((current) => {
      const next = { ...current };
      for (const result of results) {
        next[result.bucket] = result.failed;
      }
      return next;
    });
  }, [jobId]);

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
      void refreshCounts();
      return {
        matched: Boolean(swipeJson?.data?.matched),
        conversationId: swipeJson?.data?.conversationId ?? null,
      };
    }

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
        void refreshCounts();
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
        void refreshCounts();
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

  const activeTab = matchBuckets.find(
    (tab) => tab.value === activeBucket,
  ) ?? matchBuckets[0];
  const failedCountTabs = matchBuckets
    .filter((tab) => countFailures[tab.value])
    .map((tab) => tab.label)
    .join(", ");
  const swipeItems = React.useMemo(() => cards.map(toSwipeItem), [cards]);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="Candidate buckets"
          className="flex flex-wrap gap-2"
          role="tablist"
        >
          {matchBuckets.map((tab) => {
            const selected = activeBucket === tab.value;
            const count = counts[tab.value];
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="recruiter-match-results"
                onClick={() => {
                  if (tab.value === activeBucket) return;
                  setLoading(true);
                  setError(null);
                  if (tab.value === "rejected") {
                    setViewMode("list");
                  }
                  setActiveBucket(tab.value);
                }}
                className={`rounded-pill border border-line px-3 py-1.5 text-meta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                  selected
                    ? "bg-ink text-card"
                    : "bg-pill text-ink hover:bg-card"
                }`}
              >
                {tab.label}
                {count !== null && <span> ({count})</span>}
              </button>
            );
          })}
        </nav>

        {activeBucket !== "rejected" && (
          <div
            aria-label="Candidate view"
            className="inline-flex items-center gap-1 rounded-pill border border-line bg-pill p-1"
            role="group"
          >
            {(["list", "swipe"] as const).map((mode) => {
              const selected = viewMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setViewMode(mode)}
                  className={`rounded-pill px-3 py-1.5 text-meta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                    selected ? "bg-ink text-card" : "text-muted hover:text-ink"
                  }`}
                >
                  {mode === "list" ? "List" : "Swipe"}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {failedCountTabs && (
        <p className="text-meta text-muted" role="alert">
          Could not load a count for: {failedCountTabs}.
        </p>
      )}

      <div id="recruiter-match-results" role="tabpanel">
        {loading ? (
          <div className="rounded-card border border-line bg-card p-8 text-center text-body text-muted">
            Loading {activeTab.label.toLowerCase()} candidates…
          </div>
        ) : error ? (
          <div className="space-y-3 rounded-card border border-line bg-card p-8 text-center">
            <p className="text-body text-muted" role="alert">
              {error}
            </p>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setError(null);
                setRetryVersion((version) => version + 1);
                void refreshCounts();
              }}
              className="rounded-pill bg-ink px-3 py-1.5 text-meta text-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              Try again
            </button>
          </div>
        ) : cards.length === 0 ? (
          <div className="rounded-card border border-line bg-card p-8 text-center">
            <h2 className="text-title font-semibold text-ink">
              No {activeTab.label.toLowerCase()} candidates yet.
            </h2>
            <p className="mt-1 text-body text-muted">
              Candidates matching this tab will appear here.
            </p>
          </div>
        ) : viewMode === "swipe" ? (
          <div className="space-y-3">
            <p className="text-meta text-muted">
              Swipe left to reject, up to save, or right to shortlist.
            </p>
            <SwipeDeck
              items={swipeItems}
              mode="recruiter"
              headline={`${activeTab.label} candidates`}
              onSwipe={handleSwipe}
            />
          </div>
        ) : (
          <div className="space-y-3">
            {cards.map((card) => {
              const details = [
                card.city,
                card.years_experience === null
                  ? null
                  : `${card.years_experience} ${
                      card.years_experience === 1 ? "year" : "years"
                    } experience`,
                formatAvailability(card.availability),
              ]
                .filter((value): value is string => Boolean(value))
                .join(" · ");

              return (
                <article
                  key={card.id}
                  className="space-y-2 rounded-card border border-line bg-card p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h2 className="text-title font-semibold text-ink">
                        {card.full_name}
                      </h2>
                      <p className="text-body text-muted">
                        {card.primary_role ?? card.headline ?? "Professional"}
                      </p>
                      {details && (
                        <p className="text-meta text-muted">{details}</p>
                      )}
                    </div>
                    <p className="text-meta font-medium text-ink">
                      {card.matchScore}% match
                    </p>
                  </div>
                  {card.whyYouMatch.length > 0 && (
                    <ul className="flex flex-wrap gap-2">
                      {card.whyYouMatch.map((reason, index) => (
                        <li
                          key={`${card.id}-reason-${index}`}
                          className="rounded-pill bg-pill px-2.5 py-1 text-meta text-ink"
                        >
                          {reason}
                        </li>
                      ))}
                    </ul>
                  )}
                  {card.username && (
                    <Link
                      href={`/${card.username}`}
                      className="inline-flex rounded-control text-meta text-ink underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                    >
                      View profile →
                    </Link>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
