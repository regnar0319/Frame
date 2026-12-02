"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Bookmark,
  CheckCircle2,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Play,
  Send,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Database } from "@/types/database";

type RawPost = Database["public"]["Tables"]["posts"]["Row"];
type RawComment = Database["public"]["Tables"]["comments"]["Row"];
type MediaKind = Database["public"]["Enums"]["media_kind"];

export interface FeedAuthor {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
  headline: string | null;
  primary_role: string | null;
  city: string | null;
  is_verified: boolean | null;
}

export interface FeedDepartment {
  id: number;
  name: string;
  slug: string;
}

export interface FeedMediaItem {
  id: string;
  kind: MediaKind;
  storage_path: string;
  thumbnail_url: string | null;
  width: number | null;
  height: number | null;
  duration_seconds: number | null;
  position: number;
}

export interface FeedPost extends RawPost {
  author: FeedAuthor;
  department: FeedDepartment | null;
  media: FeedMediaItem[];
  liked: boolean;
  saved: boolean;
  savedByDepartments: string[];
}

export interface FeedComment extends RawComment {
  author: Pick<
    FeedAuthor,
    "id" | "full_name" | "username" | "avatar_url" | "primary_role" | "is_verified"
  >;
}

export interface PostCardProps {
  post: FeedPost;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function formatRelativeTime(isoString: string | null): string {
  if (!isoString) return "just now";
  const date = new Date(isoString);
  const diffSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSeconds < 60) return "just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d`;
  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 4) return `${diffWeeks}w`;
  return date.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
}

function formatDuration(seconds: number | null): string | null {
  if (!seconds || seconds <= 0) return null;
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = Math.floor(seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function formatSavedByText(departments: string[]): string {
  if (departments && departments.length > 0) {
    if (departments.length === 1) return `Saved by ${departments[0]} crews`;
    if (departments.length === 2) return `Saved by ${departments[0]} & ${departments[1]} crews`;
    return `Saved by ${departments[0]}, ${departments[1]} & ${departments[2]} crews`;
  }
  return "Saved by cinematographers, editors & lighting crews";
}

export function ExpandableText({ text }: { text: string }) {
  const [expanded, setExpanded] = React.useState(false);
  const isLong = text.length > 220;

  if (!isLong) {
    return (
      <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-ink">
        {text}
      </p>
    );
  }

  return (
    <div className="text-[13px] leading-relaxed text-ink">
      <p className={cn("whitespace-pre-wrap", !expanded && "line-clamp-3")}>
        {text}
      </p>
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="mt-0.5 rounded-control text-[11px] font-medium text-muted outline-none transition-colors hover:text-ink focus-visible:ring-1 focus-visible:ring-ink"
      >
        {expanded ? "show less" : "...more"}
      </button>
    </div>
  );
}

export function PostCardActions({
  post,
}: {
  post: FeedPost;
}) {
  const [liked, setLiked] = React.useState(post.liked);
  const [likesCount, setLikesCount] = React.useState(post.likes_count ?? 0);
  const [saved, setSaved] = React.useState(post.saved);
  const [shareFeedback, setShareFeedback] = React.useState(false);

  const [commentsOpen, setCommentsOpen] = React.useState(false);
  const [comments, setComments] = React.useState<FeedComment[]>([]);
  const [commentsLoaded, setCommentsLoaded] = React.useState(false);
  const [commentsLoading, setCommentsLoading] = React.useState(false);
  const [commentsCount, setCommentsCount] = React.useState(post.comments_count ?? 0);
  const [commentBody, setCommentBody] = React.useState("");
  const [commentSubmitting, setCommentSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Optimistic Like
  async function handleToggleLike() {
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikesCount((prev) => Math.max(0, prev + (nextLiked ? 1 : -1)));
    setErrorMessage(null);

    try {
      const res = await fetch("/api/v1/likes", {
        method: nextLiked ? "PUT" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType: "post", targetId: post.id }),
      });
      if (!res.ok) throw new Error("Could not update like");
    } catch {
      setLiked(!nextLiked);
      setLikesCount((prev) => Math.max(0, prev + (nextLiked ? -1 : 1)));
      setErrorMessage("Could not update like. Please sign in.");
    }
  }

  // Optimistic Save
  async function handleToggleSave() {
    const nextSaved = !saved;
    setSaved(nextSaved);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/v1/bookmarks", {
        method: nextSaved ? "PUT" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType: "post", targetId: post.id }),
      });
      if (!res.ok) throw new Error("Could not update bookmark");
    } catch {
      setSaved(!nextSaved);
      setErrorMessage("Could not save post. Please sign in.");
    }
  }

  // Share link
  async function handleShare() {
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/v1/posts/${post.id}/share`, { method: "POST" });
      if (res.ok) {
        const json = (await res.json()) as { data: { shareUrl: string } | null };
        const url = json.data?.shareUrl
          ? `${window.location.origin}${json.data.shareUrl}`
          : window.location.href;
        await navigator.clipboard.writeText(url).catch(() => undefined);
      } else {
        await navigator.clipboard.writeText(window.location.href).catch(() => undefined);
      }
      setShareFeedback(true);
      window.setTimeout(() => setShareFeedback(false), 2000);
    } catch {
      setErrorMessage("Could not copy share link.");
    }
  }

  // Comments
  async function handleToggleComments() {
    const nextOpen = !commentsOpen;
    setCommentsOpen(nextOpen);
    if (nextOpen && !commentsLoaded) {
      setCommentsLoading(true);
      try {
        const res = await fetch(`/api/v1/posts/${post.id}/comments`);
        if (res.ok) {
          const json = (await res.json()) as { data: FeedComment[] | null };
          setComments(json.data ?? []);
          setCommentsLoaded(true);
        }
      } finally {
        setCommentsLoading(false);
      }
    }
  }

  async function handleCommentSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = commentBody.trim();
    if (!trimmed || commentSubmitting) return;

    setCommentSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/v1/posts/${post.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: trimmed }),
      });

      if (!res.ok) throw new Error("Failed to post comment");

      const json = (await res.json()) as { data: FeedComment | null };
      if (json.data) {
        setComments((prev) => [...prev, json.data!]);
        setCommentsCount((prev) => prev + 1);
        setCommentBody("");
      }
    } catch {
      setErrorMessage("Could not post comment. Please sign in.");
    } finally {
      setCommentSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 pt-1">
      {/* Actions Row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4 text-[12px] text-ink">
          {/* Like */}
          <button
            type="button"
            onClick={handleToggleLike}
            aria-label={liked ? "Unlike post" : "Like post"}
            className="flex items-center gap-1.5 outline-none transition-colors hover:text-muted focus-visible:ring-1 focus-visible:ring-ink rounded-control"
          >
            <Heart
              className={cn("size-3.5 transition-colors", liked && "fill-ink text-ink")}
            />
            <span>{likesCount}</span>
          </button>

          {/* Comment */}
          <button
            type="button"
            onClick={handleToggleComments}
            aria-label="Toggle comments"
            className="flex items-center gap-1.5 outline-none transition-colors hover:text-muted focus-visible:ring-1 focus-visible:ring-ink rounded-control"
          >
            <MessageCircle className="size-3.5" />
            <span>{commentsCount} comments</span>
          </button>

          {/* Share */}
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share post"
            className="flex items-center gap-1 outline-none transition-colors hover:text-muted focus-visible:ring-1 focus-visible:ring-ink rounded-control"
          >
            <span>↗ Share</span>
            {shareFeedback && (
              <span className="text-[10px] text-muted">Copied</span>
            )}
          </button>
        </div>

        {/* Save/Bookmark */}
        <button
          type="button"
          onClick={handleToggleSave}
          aria-label={saved ? "Remove bookmark" : "Save post"}
          className={cn(
            "flex items-center gap-1 outline-none transition-colors hover:text-muted focus-visible:ring-1 focus-visible:ring-ink rounded-control text-[12px]",
            saved ? "font-semibold text-ink" : "text-muted hover:text-ink",
          )}
        >
          <Bookmark className={cn("size-3.5", saved && "fill-ink text-ink")} />
        </button>
      </div>

      {/* Social-proof line */}
      <p className="text-[10px] text-muted">
        {formatSavedByText(post.savedByDepartments)}
      </p>

      {errorMessage && (
        <p role="alert" className="text-[11px] text-ink">
          {errorMessage}
        </p>
      )}

      {/* Comments section */}
      {commentsOpen && (
        <div className="flex flex-col gap-2.5 border-t border-line pt-2.5">
          {commentsLoading ? (
            <p className="text-[11px] text-muted">Loading comments…</p>
          ) : comments.length === 0 ? (
            <p className="text-[11px] text-muted">No comments yet. Start the conversation.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {comments.map((comment) => (
                <div key={comment.id} className="flex items-start gap-2">
                  <Avatar className="size-6 shrink-0">
                    {comment.author.avatar_url && (
                      <AvatarImage src={comment.author.avatar_url} alt={comment.author.full_name} />
                    )}
                    <AvatarFallback className="text-[9px] bg-pill">{getInitials(comment.author.full_name)}</AvatarFallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-1 flex-col rounded-control bg-canvas px-2.5 py-1.5 leading-tight">
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/${comment.author.username}`}
                        className="text-[11px] font-semibold text-ink hover:underline"
                      >
                        {comment.author.full_name}
                      </Link>
                      <span className="text-[9.5px] text-muted">
                        {formatRelativeTime(comment.created_at)}
                      </span>
                    </div>
                    <p className="text-[12px] text-ink mt-0.5">{comment.body}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleCommentSubmit} className="flex items-center gap-2">
            <Input
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              placeholder="Add a comment…"
              aria-label="Add a comment"
              className="h-8 text-[12px]"
            />
            <Button
              type="submit"
              size="sm"
              disabled={commentSubmitting || !commentBody.trim()}
              className="h-8 px-3 text-[11px] bg-accent text-accent-foreground hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Send className="size-3" />
              <span>Post</span>
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}

export function PostCard({ post }: PostCardProps) {
  const authorRole = post.author.primary_role ?? post.author.headline;
  const relativeTime = formatRelativeTime(post.created_at);

  const hasMedia = post.media && post.media.length > 0;
  const primaryMedia = hasMedia ? post.media[0] : null;
  const isVideo = post.kind === "video" || primaryMedia?.kind === "video";

  // Chip label (e.g. "BEHIND THE SCENES / 00:42")
  const durationText = formatDuration(primaryMedia?.duration_seconds ?? null);
  const rawLabel = post.label || (isVideo ? "Behind the scenes" : null);
  const chipLabel = rawLabel
    ? durationText
      ? `${rawLabel.toUpperCase()} / ${durationText}`
      : rawLabel.toUpperCase()
    : durationText
      ? `MEDIA / ${durationText}`
      : null;

  return (
    <article
      aria-label={`Post by ${post.author.full_name}`}
      className="flex flex-col gap-3 rounded-card border border-line bg-card p-4 text-ink"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link href={`/${post.author.username}`} className="shrink-0">
            <Avatar className="size-9">
              {post.author.avatar_url && (
                <AvatarImage src={post.author.avatar_url} alt={post.author.full_name} />
              )}
              <AvatarFallback className="text-[11px] font-medium bg-pill">{getInitials(post.author.full_name)}</AvatarFallback>
            </Avatar>
          </Link>

          {hasMedia ? (
            /* Two-line header for media posts: Name / Role · City / 2h */
            <div className="flex min-w-0 flex-col leading-tight">
              <div className="flex items-center gap-1">
                <Link
                  href={`/${post.author.username}`}
                  className="truncate text-[13px] font-semibold text-ink hover:underline"
                >
                  {post.author.full_name}
                </Link>
                {post.author.is_verified && (
                  <CheckCircle2
                    aria-label="Verified professional"
                    className="size-3 shrink-0 text-ink"
                  />
                )}
              </div>
              <span className="truncate text-[11px] text-muted">
                {[authorRole, post.author.city].filter(Boolean).join(" · ")}
                {relativeTime ? ` / ${relativeTime}` : ""}
              </span>
            </div>
          ) : (
            /* Single-line header for text-only posts: Name · Role */
            <div className="flex min-w-0 items-center gap-1.5 leading-tight">
              <Link
                href={`/${post.author.username}`}
                className="truncate text-[13px] font-semibold text-ink hover:underline"
              >
                {post.author.full_name}
              </Link>
              {post.author.is_verified && (
                <CheckCircle2
                  aria-label="Verified professional"
                  className="size-3 shrink-0 text-ink"
                />
              )}
              {authorRole && (
                <span className="truncate text-[12px] text-muted">
                  · {authorRole}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Menu button */}
        <button
          type="button"
          aria-label="More options for this post"
          className="flex size-7 shrink-0 items-center justify-center rounded-control text-muted outline-none transition-colors hover:bg-pill hover:text-ink focus-visible:ring-1 focus-visible:ring-ink"
        >
          <MoreHorizontal className="size-4" />
        </button>
      </div>

      {/* Body text with line clamp & expander */}
      {post.body && <ExpandableText text={post.body} />}

      {/* Media container */}
      {hasMedia && primaryMedia && (
        <div className="relative aspect-video w-full overflow-hidden rounded-control border border-line bg-pill">
          {primaryMedia.thumbnail_url || primaryMedia.storage_path ? (
            <Image
              src={primaryMedia.thumbnail_url || primaryMedia.storage_path}
              alt={post.label ?? `Media shared by ${post.author.full_name}`}
              fill
              unoptimized
              className="object-cover grayscale"
            />
          ) : (
            <div className="flex size-full items-center justify-center bg-pill text-muted text-[11px]">
              Media unavailable
            </div>
          )}

          {/* Centered white circular play button with black triangle */}
          {isVideo && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="flex size-11 items-center justify-center rounded-pill bg-card text-ink shadow-md transition-transform hover:scale-105">
                <Play className="ml-0.5 size-5 fill-ink text-ink" />
              </div>
            </div>
          )}

          {/* Bottom-left Light Pill Chip */}
          {chipLabel && (
            <span className="absolute bottom-3 left-3 z-10 rounded-pill bg-card/95 border border-line px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-ink shadow-sm">
              {chipLabel}
            </span>
          )}
        </div>
      )}

      {/* Actions Row & Social Proof */}
      <PostCardActions post={post} />
    </article>
  );
}
