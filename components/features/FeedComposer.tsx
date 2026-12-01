"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Image as ImageIcon, Plus } from "lucide-react";
import { z } from "zod";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PostCard, type FeedDepartment, type FeedPost } from "@/components/features/PostCard";
import { cn } from "@/lib/utils";
import type { Database } from "@/types/database";

type PostKind = Database["public"]["Enums"]["post_kind"];
export type FeedTab = "foryou" | "following" | "departments";

export interface ComposerViewer {
  id?: string;
  full_name: string;
  avatar_url: string | null;
}

export interface FeedComposerProps {
  viewer: ComposerViewer;
  departments: FeedDepartment[];
  onPostCreated?: (post: FeedPost) => void;
}

export interface FeedListProps {
  tab: FeedTab;
  emptyMessage: string;
  viewer: ComposerViewer;
  departments: FeedDepartment[];
  initialPosts: FeedPost[];
  initialNextCursor: string | null;
}

const postFormSchema = z.object({
  kind: z.enum(["post", "photo", "video"]).default("post"),
  body: z.string().trim().min(1, "Please share a few thoughts, a wrap note, or work in progress.").max(3000),
  label: z.string().trim().max(60).optional(),
  departmentId: z.number().int().positive().nullable().optional(),
  mediaUrl: z.string().trim().url("Please enter a valid media URL").optional().or(z.literal("")),
});

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function ConnectButton({
  addresseeId,
  addresseeName,
}: {
  addresseeId: string;
  addresseeName: string;
}) {
  const [requested, setRequested] = React.useState(false);

  async function handleConnect(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (requested) return;
    setRequested(true);

    try {
      // Sends POST /api/v1/connections { addresseeId }.
      // TODO: Connects to POST /api/v1/connections when the connections route is implemented in Sprint 1 Network module.
      await fetch("/api/v1/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addresseeId }),
      }).catch(() => undefined);
    } catch {
      // Optimistic
    }
  }

  if (requested) {
    return (
      <span className="text-[11px] font-medium text-muted">
        Requested
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={handleConnect}
      aria-label={`Connect with ${addresseeName}`}
      className="flex size-7 items-center justify-center rounded-control text-ink outline-none transition-colors hover:bg-pill focus-visible:ring-1 focus-visible:ring-ink"
    >
      <Plus className="size-4" />
    </button>
  );
}

export function FeedComposer({
  viewer,
  departments,
  onPostCreated,
}: FeedComposerProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [kind, setKind] = React.useState<"post" | "photo" | "video">("post");
  const [body, setBody] = React.useState("");
  const [label, setLabel] = React.useState("");
  const [mediaUrl, setMediaUrl] = React.useState("");
  const [departmentId, setDepartmentId] = React.useState<string>("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const firstName = viewer.full_name?.trim().split(" ")[0] || "there";

  function handleOpenWithKind(selectedKind: "post" | "photo" | "video") {
    setKind(selectedKind);
    setError(null);
    setOpen(true);
  }

  function handleReset() {
    setBody("");
    setLabel("");
    setMediaUrl("");
    setDepartmentId("");
    setError(null);
    setSubmitting(false);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const validation = postFormSchema.safeParse({
      kind,
      body,
      label: label.trim() || undefined,
      departmentId: departmentId ? Number(departmentId) : null,
      mediaUrl: mediaUrl.trim() || undefined,
    });

    if (!validation.success) {
      setError(validation.error.issues[0]?.message ?? "Please check your post details.");
      return;
    }

    setSubmitting(true);

    try {
      const payload: {
        kind: PostKind;
        body: string;
        label: string | null;
        departmentId: number | null;
        mediaUrl?: string;
      } = {
        kind: validation.data.kind,
        body: validation.data.body,
        label: validation.data.label ? validation.data.label.toUpperCase() : null,
        departmentId: validation.data.departmentId ?? null,
        mediaUrl: validation.data.mediaUrl ? validation.data.mediaUrl : undefined,
      };

      const res = await fetch("/api/v1/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as {
        data: FeedPost | null;
        error: string | null;
      };

      if (!res.ok || !json.data) {
        throw new Error(json.error ?? "Could not share post. Please sign in.");
      }

      const finalPost: FeedPost = {
        ...json.data,
        media: validation.data.mediaUrl
          ? [
              {
                id: `opt-${Date.now()}`,
                kind: validation.data.kind === "video" ? "video" : "image",
                storage_path: validation.data.mediaUrl,
                thumbnail_url: validation.data.mediaUrl,
                width: 1920,
                height: 1080,
                duration_seconds: validation.data.kind === "video" ? 42 : null,
                position: 0,
              },
            ]
          : json.data.media,
      };

      onPostCreated?.(finalPost);
      router.refresh();
      handleReset();
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not share your post.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      {/* Single-row Composer Card */}
      <div
        role="button"
        tabIndex={0}
        id="composer-input"
        onClick={() => handleOpenWithKind("post")}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleOpenWithKind("post");
          }
        }}
        aria-label={`What are you creating, ${firstName}?`}
        className="flex items-center justify-between gap-3 rounded-card border border-line bg-card p-3 sm:px-4 sm:py-3.5 cursor-pointer outline-none transition-colors hover:border-muted/50 focus-visible:ring-2 focus-visible:ring-ink"
      >
        <div className="flex min-w-0 items-center gap-3">
          <Avatar className="size-9 shrink-0">
            {viewer.avatar_url && (
              <AvatarImage src={viewer.avatar_url} alt={viewer.full_name} />
            )}
            <AvatarFallback className="text-[11px] font-medium bg-pill">{getInitials(viewer.full_name)}</AvatarFallback>
          </Avatar>
          <span className="truncate text-[13px] text-muted">
            What are you creating, {firstName}?
          </span>
        </div>

        <span className="shrink-0 text-[11px] font-semibold text-ink">
          Photo / Video / Post
        </span>
      </div>

      {/* Composer Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Share your work</DialogTitle>
            <DialogDescription>
              Share a frame, wrap note, or work in progress with India&apos;s creative network.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {/* Kind Switcher Tabs */}
            <div
              role="group"
              aria-label="Post kind"
              className="flex items-center gap-1 rounded-pill bg-pill p-1"
            >
              <button
                type="button"
                onClick={() => setKind("post")}
                className={cn(
                  "flex-1 rounded-pill py-1 text-meta font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ink",
                  kind === "post" ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink",
                )}
              >
                Post
              </button>
              <button
                type="button"
                onClick={() => setKind("photo")}
                className={cn(
                  "flex-1 rounded-pill py-1 text-meta font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ink",
                  kind === "photo" ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink",
                )}
              >
                Photo
              </button>
              <button
                type="button"
                onClick={() => setKind("video")}
                className={cn(
                  "flex-1 rounded-pill py-1 text-meta font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ink",
                  kind === "video" ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink",
                )}
              >
                Video
              </button>
            </div>

            {/* Main Text Area */}
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="What are you creating, working on, or looking for?"
              aria-label="Post content"
              autoFocus
              className="w-full resize-none rounded-control border border-line bg-card p-3 text-[13px] text-ink outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            />

            {/* Media URL Field (for Photo/Video prototype input) */}
            {(kind === "photo" || kind === "video") && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="composer-media-url" className="text-eyebrow uppercase tracking-widest text-muted">
                  {kind === "photo" ? "Photo URL" : "Video URL"}
                </label>
                <div className="relative">
                  <ImageIcon
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                  />
                  <Input
                    id="composer-media-url"
                    type="url"
                    value={mediaUrl}
                    onChange={(e) => setMediaUrl(e.target.value)}
                    placeholder="https://images.unsplash.com/photo-..."
                    aria-label="Media asset URL"
                    className="h-9 pl-9"
                  />
                </div>
              </div>
            )}

            {/* Label and Department Row */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="composer-label" className="text-eyebrow uppercase tracking-widest text-muted">
                  Label (Optional)
                </label>
                <Input
                  id="composer-label"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. BEHIND THE SCENES"
                  aria-label="Post label"
                  className="h-9"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="composer-dept" className="text-eyebrow uppercase tracking-widest text-muted">
                  Department
                </label>
                <select
                  id="composer-dept"
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  aria-label="Tag a department"
                  className="h-9 rounded-control border border-line bg-card px-2.5 text-meta text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink"
                >
                  <option value="">All departments</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={String(dept.id)}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <p role="alert" className="text-meta text-ink font-medium">
                {error}
              </p>
            )}

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting || !body.trim()}
                className="bg-accent text-accent-foreground font-medium hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent"
              >
                {submitting ? "Posting…" : "Post"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function FeedList({
  tab,
  emptyMessage,
  viewer,
  departments,
  initialPosts,
  initialNextCursor,
}: FeedListProps) {
  const [prevInitialPosts, setPrevInitialPosts] = React.useState(initialPosts);
  const [prevInitialNextCursor, setPrevInitialNextCursor] = React.useState(initialNextCursor);
  const [posts, setPosts] = React.useState<FeedPost[]>(initialPosts);
  const [nextCursor, setNextCursor] = React.useState<string | null>(initialNextCursor);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  if (prevInitialPosts !== initialPosts || prevInitialNextCursor !== initialNextCursor) {
    setPrevInitialPosts(initialPosts);
    setPrevInitialNextCursor(initialNextCursor);
    setPosts(initialPosts);
    setNextCursor(initialNextCursor);
    setError(null);
  }

  function handlePostCreated(newPost: FeedPost) {
    setPosts((prev) => [newPost, ...prev]);
  }

  async function handleLoadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/v1/feed?tab=${encodeURIComponent(tab)}&cursor=${encodeURIComponent(nextCursor)}`,
      );
      const json = (await res.json()) as {
        data: FeedPost[] | null;
        error: string | null;
        nextCursor?: string | null;
      };

      if (!res.ok || !json.data) {
        throw new Error(json.error ?? "Could not load more posts");
      }

      setPosts((prev) => [...prev, ...json.data!]);
      setNextCursor(json.nextCursor ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load more posts");
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Single-row Composer Trigger Card */}
      <FeedComposer
        viewer={viewer}
        departments={departments}
        onPostCreated={handlePostCreated}
      />

      {error && (
        <div className="rounded-card border border-line bg-card p-4 text-body text-ink">
          {error}
        </div>
      )}

      {posts.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-card border border-line bg-card py-12 px-6 text-center">
          <p className="text-[14px] font-semibold text-ink">Nothing here yet</p>
          <p className="max-w-sm text-[13px] text-muted">{emptyMessage}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}

          {nextCursor && (
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={handleLoadMore}
                disabled={loadingMore}
              >
                {loadingMore ? "Loading…" : "Load more"}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
