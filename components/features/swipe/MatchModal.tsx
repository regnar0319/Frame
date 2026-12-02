"use client";

import Link from "next/link";
import { MessageSquare, Sparkles } from "lucide-react";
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
import type { MatchResult } from "./types";

interface MatchModalProps {
  open: boolean;
  match: MatchResult | null;
  viewerName?: string;
  viewerAvatarUrl?: string | null;
  onClose: () => void;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "C";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function MatchModal({
  open,
  match,
  viewerName = "You",
  viewerAvatarUrl = null,
  onClose,
}: MatchModalProps) {
  if (!match) return null;

  const messageHref = match.conversationId
    ? `/messages?conversationId=${encodeURIComponent(match.conversationId)}`
    : match.recipientProfileId
      ? `/messages?to=${encodeURIComponent(match.recipientProfileId)}`
      : "/messages";

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-md border-line bg-card text-ink">
        <DialogHeader className="items-center text-center">
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-accent px-3 py-1 text-eyebrow font-semibold uppercase tracking-widest text-accent-foreground">
            <Sparkles className="size-3" aria-hidden="true" />
            Mutual Match · {match.matchScore}%
          </span>
          <DialogTitle className="pt-2 text-h1 font-semibold tracking-tight text-ink">
            It&apos;s a Match!
          </DialogTitle>
          <DialogDescription className="text-body text-muted">
            You and <span className="font-medium text-ink">{match.partyName}</span>{" "}
            connected for <span className="font-medium text-ink">{match.roleTitle}</span>.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-center gap-4 py-4">
          <Avatar className="size-16 border-2 border-line">
            {viewerAvatarUrl && (
              <AvatarImage src={viewerAvatarUrl} alt={viewerName} />
            )}
            <AvatarFallback className="bg-pill text-body font-semibold text-ink">
              {initials(viewerName)}
            </AvatarFallback>
          </Avatar>

          <span className="flex size-8 items-center justify-center rounded-pill bg-accent text-accent-foreground">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>

          <Avatar className="size-16 border-2 border-accent">
            {match.partyAvatarUrl && (
              <AvatarImage src={match.partyAvatarUrl} alt={match.partyName} />
            )}
            <AvatarFallback className="bg-pill text-body font-semibold text-ink">
              {initials(match.partyName)}
            </AvatarFallback>
          </Avatar>
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-center">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            className="w-full sm:w-auto border-line bg-card text-ink hover:bg-pill focus-visible:ring-accent"
          >
            Keep Swiping
          </Button>
          <Button
            asChild
            className="w-full sm:w-auto rounded-control bg-accent text-accent-foreground hover:bg-accent/90 focus-visible:ring-accent"
          >
            <Link href={messageHref}>
              <MessageSquare className="mr-1.5 size-4" aria-hidden="true" />
              Message Now
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
