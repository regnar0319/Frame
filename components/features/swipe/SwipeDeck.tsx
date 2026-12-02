"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BadgeCheck,
  Bookmark,
  Check,
  Clock,
  Lock,
  MapPin,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import VerifiedProductionHouseBadge from "@/components/features/VerifiedProductionHouseBadge";
import { MatchModal } from "./MatchModal";
import { MatchScoreRing } from "./MatchScoreRing";
import type {
  MatchResult,
  SwipeDeckItem,
  SwipeDirection,
} from "./types";
import { cn } from "@/lib/utils";

interface SwipeDeckProps {
  items: SwipeDeckItem[];
  mode: "talent" | "recruiter";
  headline: string;
  listHref?: string;
  onBackToList?: () => void;
  viewerName?: string;
  viewerAvatarUrl?: string | null;
  onSwipe?: (
    item: SwipeDeckItem,
    direction: SwipeDirection,
  ) => Promise<{ matched?: boolean; conversationId?: string | null } | void>;
}

const SWIPE_THRESHOLD_X = 100;
const SWIPE_THRESHOLD_Y = -90;

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "C";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function SwipeDeck({
  items,
  mode,
  headline,
  listHref,
  onBackToList,
  viewerName = "You",
  viewerAvatarUrl = null,
  onSwipe,
}: SwipeDeckProps) {
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [submitting, setSubmitting] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [feedbackToast, setFeedbackToast] = React.useState<string | null>(null);
  const [matchResult, setMatchResult] = React.useState<MatchResult | null>(null);

  // Pointer drag state
  const [dragOffset, setDragOffset] = React.useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [isDragging, setIsDragging] = React.useState(false);
  const dragStartRef = React.useRef<{ x: number; y: number } | null>(null);

  const totalCount = items.length;
  const currentItem = currentIndex < totalCount ? items[currentIndex] : null;
  const isLocked = Boolean(
    currentItem?.kind === "talent" && currentItem.eligibilityLock?.locked,
  );
  const rightActionLabel = mode === "talent" ? "Apply" : "Shortlist";

  const triggerSwipe = React.useCallback(
    async (direction: SwipeDirection) => {
      if (!currentItem || submitting) return;
      if (direction === "right" && isLocked) {
        return;
      }

      setSubmitting(true);
      setActionError(null);
      setFeedbackToast(null);

      try {
        const result = await onSwipe?.(currentItem, direction);

        if (direction === "up") {
          setFeedbackToast("Saved to your shortlist");
        } else if (direction === "right") {
          setFeedbackToast(
            mode === "talent" ? "Application sent" : "Candidate shortlisted",
          );
        }

        if (result?.matched) {
          setMatchResult({
            matched: true,
            conversationId: result.conversationId ?? null,
            recipientProfileId:
              currentItem.kind === "recruiter"
                ? currentItem.profileId
                : (currentItem.organizationOwnerId ?? null),
            partyName:
              currentItem.kind === "talent"
                ? currentItem.organizationName
                : currentItem.fullName,
            partyAvatarUrl:
              currentItem.kind === "recruiter" ? currentItem.avatarUrl : null,
            roleTitle:
              currentItem.kind === "talent"
                ? currentItem.title
                : currentItem.primaryCraft,
            matchScore: currentItem.matchScore,
          });
        }

        setCurrentIndex((prev) => prev + 1);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Could not complete action. Please try again.";
        setActionError(msg);
      } finally {
        setSubmitting(false);
        setDragOffset({ x: 0, y: 0 });
        setIsDragging(false);
        dragStartRef.current = null;
      }
    },
    [currentItem, isLocked, mode, onSwipe, submitting],
  );

  // Keyboard navigation (← Pass, ↑ Save, → Apply/Shortlist)
  React.useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (matchResult !== null || !currentItem || submitting) return;

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        void triggerSwipe("left");
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        void triggerSwipe("up");
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        if (!isLocked) {
          void triggerSwipe("right");
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentItem, isLocked, matchResult, submitting, triggerSwipe]);

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!currentItem || submitting) return;
    // Do not start drag from interactive buttons or links inside card
    const target = event.target as HTMLElement | null;
    if (target?.closest("button, a")) return;

    dragStartRef.current = { x: event.clientX, y: event.clientY };
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!isDragging || !dragStartRef.current) return;
    const dx = event.clientX - dragStartRef.current.x;
    const dy = event.clientY - dragStartRef.current.y;
    // Prevent dragging far right when locked
    const clampedX = isLocked && dx > 36 ? 36 : dx;
    setDragOffset({ x: clampedX, y: Math.min(20, dy) });
  }

  function handlePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (!isDragging) return;
    event.currentTarget.releasePointerCapture(event.pointerId);

    // Evaluate upward swipe first so diagonal upward drags trigger "up" cleanly
    if (
      dragOffset.y <= SWIPE_THRESHOLD_Y &&
      Math.abs(dragOffset.y) > Math.abs(dragOffset.x)
    ) {
      void triggerSwipe("up");
      return;
    }
    if (dragOffset.x <= -SWIPE_THRESHOLD_X) {
      void triggerSwipe("left");
      return;
    }
    if (dragOffset.x >= SWIPE_THRESHOLD_X && !isLocked) {
      void triggerSwipe("right");
      return;
    }

    setDragOffset({ x: 0, y: 0 });
    setIsDragging(false);
    dragStartRef.current = null;
  }

  function handleResetDeck() {
    setCurrentIndex(0);
    setActionError(null);
    setFeedbackToast(null);
  }

  // Stamp feedback while dragging (upward prioritized over diagonal)
  const activeStamp =
    dragOffset.y <= -45 && Math.abs(dragOffset.y) > Math.abs(dragOffset.x)
      ? "SAVED"
      : dragOffset.x <= -45
        ? "PASS"
        : dragOffset.x >= 45 && !isLocked
          ? "ACCEPT"
          : null;

  const progressPercent =
    totalCount > 0
      ? Math.min(100, Math.round(((currentIndex + (currentItem ? 1 : 0)) / totalCount) * 100))
      : 0;

  return (
    <>
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        {/* LEFT INFO PANEL (Always Dark Crimson Gradient #5C0F1D -> #0E0B0D) */}
        <aside className="flex flex-col justify-between gap-6 rounded-card bg-swipe-panel-gradient p-6 text-accent-foreground">
          <div className="space-y-5">
            <div className="space-y-2">
              <p className="text-eyebrow font-semibold uppercase tracking-widest text-accent-foreground/70">
                SMART MATCHING
              </p>
              <h2 className="text-h1 font-semibold tracking-tight text-accent-foreground">
                {headline}
              </h2>
            </div>

            {currentItem ? (
              <div className="flex items-start gap-4 rounded-card border border-accent-foreground/15 bg-accent-foreground/5 p-4">
                <MatchScoreRing score={currentItem.matchScore} size={82} />
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-eyebrow font-semibold uppercase tracking-widest text-accent-foreground/70">
                    WHY YOU MATCH
                  </p>
                  <ul className="space-y-1.5">
                    {currentItem.matchReasons.slice(0, 3).map((reason) => (
                      <li
                        key={reason.id}
                        className="flex items-start gap-1.5 text-meta text-accent-foreground/90"
                      >
                        <Check
                          className="mt-0.5 size-3.5 shrink-0 text-accent"
                          aria-hidden="true"
                        />
                        <span>{reason.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="rounded-card border border-accent-foreground/15 bg-accent-foreground/5 p-4 text-meta text-accent-foreground/90">
                All available matches in this deck have been reviewed.
              </div>
            )}
          </div>

          <div className="space-y-4">
            {/* Gesture / Keyboard Legend */}
            <div className="flex flex-wrap items-center gap-2 text-eyebrow uppercase tracking-widest text-accent-foreground/80">
              <span className="inline-flex items-center gap-1 rounded-pill border border-accent-foreground/20 px-2.5 py-1">
                <ArrowLeft className="size-3" aria-hidden="true" />
                PASS
              </span>
              <span className="inline-flex items-center gap-1 rounded-pill border border-accent-foreground/20 px-2.5 py-1">
                <ArrowUp className="size-3" aria-hidden="true" />
                SAVE
              </span>
              <span className="inline-flex items-center gap-1 rounded-pill border border-accent-foreground/20 px-2.5 py-1">
                <ArrowRight className="size-3" aria-hidden="true" />
                {rightActionLabel.toUpperCase()}
              </span>
            </div>

            {/* Deck Counter Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-eyebrow uppercase tracking-widest text-accent-foreground/75">
                <span>
                  {currentItem
                    ? `${currentIndex + 1} OF ${totalCount} MATCHES`
                    : `${totalCount} OF ${totalCount} REVIEWED`}
                </span>
                <span>{progressPercent}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-pill bg-accent-foreground/20">
                <div
                  className="h-full rounded-pill bg-accent transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </div>
        </aside>

        {/* RIGHT INTERACTIVE SWIPE CARD */}
        <section
          aria-label="Interactive match card"
          className="flex flex-col justify-between gap-4"
        >
          {currentItem ? (
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={() => {
                setDragOffset({ x: 0, y: 0 });
                setIsDragging(false);
              }}
              style={{
                transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotate(${dragOffset.x * 0.03}deg)`,
              }}
              className={cn(
                "relative flex flex-1 touch-none select-none flex-col justify-between overflow-hidden rounded-card border border-line bg-card text-ink",
                isDragging
                  ? "cursor-grabbing transition-none"
                  : "cursor-grab transition-transform duration-200",
              )}
            >
              {/* Drag Stamp Feedback */}
              {activeStamp && (
                <div className="pointer-events-none absolute right-5 top-5 z-20 rounded-control border-2 border-accent bg-card/95 px-3 py-1 text-meta font-bold uppercase tracking-widest text-accent">
                  {activeStamp}
                </div>
              )}

              {/* Card Body */}
              <div>
                {currentItem.kind === "talent" ? (
                  <>
                    {/* Talent Cover Banner */}
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-feature-gradient px-6 py-4 text-accent-foreground">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-pill bg-card/15 px-2.5 py-0.5 text-eyebrow font-semibold uppercase tracking-widest text-accent-foreground">
                          {currentItem.categoryLabel ||
                            currentItem.projectTitle ||
                            "Production Role"}
                        </span>
                        {currentItem.eligibilityLock?.locked && (
                          <span className="inline-flex items-center gap-1 rounded-pill bg-card px-2.5 py-0.5 text-eyebrow font-semibold uppercase tracking-wider text-ink">
                            <Lock className="size-3" aria-hidden="true" />
                            Locked
                          </span>
                        )}
                      </div>
                      <span className="rounded-pill bg-accent px-2.5 py-0.5 text-eyebrow font-semibold uppercase tracking-widest text-accent-foreground">
                        {currentItem.matchScore}% MATCH
                      </span>
                    </div>

                    <div className="space-y-4 p-6">
                      <div className="space-y-1.5">
                        <h3 className="text-h1 font-semibold tracking-tight text-ink">
                          {currentItem.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2 text-body text-muted">
                          {currentItem.organizationSlug ? (
                            <Link
                              href={`/organizations/${currentItem.organizationSlug}`}
                              className="font-medium text-ink hover:text-accent hover:underline outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-control"
                            >
                              {currentItem.organizationName}
                            </Link>
                          ) : (
                            <span className="font-medium text-ink">
                              {currentItem.organizationName}
                            </span>
                          )}
                          {currentItem.organizationVerified && (
                            <VerifiedProductionHouseBadge />
                          )}
                        </div>
                      </div>

                      {/* Meta Row */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-meta text-muted">
                        <span className="inline-flex items-center gap-1 text-ink">
                          <MapPin className="size-3.5 text-muted" aria-hidden="true" />
                          {currentItem.locationLabel}
                        </span>
                        {currentItem.durationLabel && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="size-3.5 text-muted" aria-hidden="true" />
                            {currentItem.durationLabel}
                          </span>
                        )}
                        <span className="font-semibold text-ink">
                          {currentItem.payLabel}
                        </span>
                      </div>

                      {/* Eligibility Lock Notice (#6) */}
                      {currentItem.eligibilityLock?.locked && (
                        <div className="flex items-start gap-2.5 rounded-control border border-line bg-pill p-3.5 text-meta text-ink">
                          <Lock
                            className="mt-0.5 size-4 shrink-0 text-accent"
                            aria-hidden="true"
                          />
                          <div className="space-y-0.5">
                            <p className="font-semibold text-ink">
                              Full-time eligibility requirement
                            </p>
                            <p className="text-muted">
                              {currentItem.eligibilityLock.message}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Skills */}
                      {currentItem.skills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {currentItem.skills.slice(0, 6).map((skill) => (
                            <span
                              key={skill}
                              className="rounded-pill bg-pill px-2.5 py-1 text-meta text-ink"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      )}

                      {currentItem.description && (
                        <p className="line-clamp-3 text-body text-muted">
                          {currentItem.description}
                        </p>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    {/* Recruiter Applicant Banner */}
                    <div className="flex items-center justify-between gap-2 bg-feature-gradient px-6 py-4 text-accent-foreground">
                      <span className="rounded-pill bg-card/15 px-2.5 py-0.5 text-eyebrow font-semibold uppercase tracking-widest text-accent-foreground">
                        {currentItem.primaryCraft}
                      </span>
                      <span className="rounded-pill bg-accent px-2.5 py-0.5 text-eyebrow font-semibold uppercase tracking-widest text-accent-foreground">
                        {currentItem.matchScore}% MATCH
                      </span>
                    </div>

                    <div className="space-y-4 p-6">
                      <div className="flex items-start gap-4">
                        <Avatar className="size-14 shrink-0 border border-line">
                          {currentItem.avatarUrl && (
                            <AvatarImage
                              src={currentItem.avatarUrl}
                              alt={currentItem.fullName}
                            />
                          )}
                          <AvatarFallback className="bg-pill text-body font-semibold text-ink">
                            {initials(currentItem.fullName)}
                          </AvatarFallback>
                        </Avatar>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {currentItem.username ? (
                              <Link
                                href={`/${currentItem.username}`}
                                className="text-h1 font-semibold tracking-tight text-ink hover:text-accent hover:underline outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-control"
                              >
                                {currentItem.fullName}
                              </Link>
                            ) : (
                              <h3 className="text-h1 font-semibold tracking-tight text-ink">
                                {currentItem.fullName}
                              </h3>
                            )}
                            {currentItem.isVerified && (
                              <BadgeCheck
                                className="size-5 shrink-0 text-accent"
                                aria-label="Verified profile"
                              />
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-meta text-muted">
                            <span className="inline-flex items-center gap-1 rounded-pill bg-pill px-2.5 py-0.5 font-medium text-ink">
                              <BadgeCheck
                                className="size-3.5 text-accent"
                                aria-hidden="true"
                              />
                              {currentItem.verifiedCreditsCount} Verified Credits
                            </span>
                            {currentItem.locationLabel && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="size-3.5" aria-hidden="true" />
                                {currentItem.locationLabel}
                              </span>
                            )}
                            {currentItem.availabilityLabel && (
                              <span>· {currentItem.availabilityLabel}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {currentItem.topCredits.length > 0 && (
                        <div className="space-y-1.5 rounded-control border border-line bg-canvas p-3.5">
                          <p className="text-eyebrow font-semibold uppercase tracking-widest text-muted">
                            TOP CREDITS
                          </p>
                          <ul className="space-y-1 text-meta text-ink">
                            {currentItem.topCredits.slice(0, 3).map((credit) => (
                              <li key={credit} className="truncate">
                                • {credit}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {currentItem.skills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {currentItem.skills.slice(0, 6).map((skill) => (
                            <span
                              key={skill}
                              className="rounded-pill bg-pill px-2.5 py-1 text-meta text-ink"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      )}

                      {currentItem.bio && (
                        <p className="line-clamp-3 text-body text-muted">
                          {currentItem.bio}
                        </p>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Error / Toast Banner */}
              {(actionError || feedbackToast) && (
                <div className="px-6 pb-2">
                  {actionError && (
                    <p role="alert" className="text-meta font-medium text-accent">
                      {actionError}
                    </p>
                  )}
                  {!actionError && feedbackToast && (
                    <p className="text-meta font-medium text-muted">
                      {feedbackToast}
                    </p>
                  )}
                </div>
              )}

              {/* Bottom Action Buttons */}
              <div className="flex items-center justify-between gap-3 border-t border-line bg-canvas/60 px-6 py-4">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={submitting}
                  onClick={() => void triggerSwipe("left")}
                  aria-label="Pass"
                  className="flex-1 rounded-control border-line bg-card text-ink hover:bg-pill focus-visible:ring-accent"
                >
                  <X className="mr-1.5 size-4" aria-hidden="true" />
                  Pass
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  disabled={submitting}
                  onClick={() => void triggerSwipe("up")}
                  aria-label="Save"
                  className="rounded-control border-line bg-card px-4 text-ink hover:bg-pill focus-visible:ring-accent"
                >
                  <Bookmark className="mr-1.5 size-4" aria-hidden="true" />
                  Save
                </Button>

                <Button
                  type="button"
                  disabled={submitting || isLocked}
                  aria-disabled={isLocked}
                  onClick={() => void triggerSwipe("right")}
                  className="flex-1 rounded-control bg-accent text-accent-foreground hover:bg-accent/90 focus-visible:ring-accent"
                >
                  {isLocked ? (
                    <>
                      <Lock className="mr-1.5 size-4" aria-hidden="true" />
                      Locked
                    </>
                  ) : (
                    <>
                      <Check className="mr-1.5 size-4" aria-hidden="true" />
                      {rightActionLabel}
                    </>
                  )}
                </Button>
              </div>
            </div>
          ) : (
            /* Empty / End-of-Deck State */
            <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-card border border-line bg-card p-10 text-center text-ink">
              <span className="flex size-12 items-center justify-center rounded-pill bg-pill text-accent">
                <Sparkles className="size-6" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <h3 className="text-title font-semibold text-ink">
                  You&apos;ve reviewed all matches
                </h3>
                <p className="max-w-sm text-body text-muted">
                  Check back soon for new matches, or switch back to the list view.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleResetDeck}
                  className="rounded-control border-line bg-card text-ink hover:bg-pill focus-visible:ring-accent"
                >
                  <RotateCcw className="mr-1.5 size-4" aria-hidden="true" />
                  Reset Deck
                </Button>
                {listHref && !onBackToList ? (
                  <Button
                    asChild
                    className="rounded-control bg-accent text-accent-foreground hover:bg-accent/90 focus-visible:ring-accent"
                  >
                    <Link href={listHref}>Back to List</Link>
                  </Button>
                ) : onBackToList ? (
                  <Button
                    type="button"
                    onClick={onBackToList}
                    className="rounded-control bg-accent text-accent-foreground hover:bg-accent/90 focus-visible:ring-accent"
                  >
                    Back to List
                  </Button>
                ) : null}
              </div>
            </div>
          )}
        </section>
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
