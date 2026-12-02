"use client";

import Link from "next/link";
import { LayoutList, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export type ViewMode = "list" | "swipe";

interface ViewModeToggleProps {
  mode: ViewMode;
  listHref?: string;
  swipeHref?: string;
  onChange?: (mode: ViewMode) => void;
  className?: string;
}

export function ViewModeToggle({
  mode,
  listHref,
  swipeHref,
  onChange,
  className,
}: ViewModeToggleProps) {
  const pillBase =
    "inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-meta font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent";

  const activeClass = "bg-accent text-accent-foreground";
  const inactiveClass = "text-muted hover:text-ink";

  return (
    <div
      role="tablist"
      aria-label="View mode"
      className={cn(
        "inline-flex items-center gap-1 rounded-pill border border-line bg-pill p-1",
        className,
      )}
    >
      {listHref && !onChange ? (
        <Link
          href={listHref}
          role="tab"
          aria-selected={mode === "list"}
          className={cn(pillBase, mode === "list" ? activeClass : inactiveClass)}
        >
          <LayoutList className="size-3.5 shrink-0" aria-hidden="true" />
          <span>List</span>
        </Link>
      ) : (
        <button
          type="button"
          role="tab"
          aria-selected={mode === "list"}
          onClick={() => onChange?.("list")}
          className={cn(pillBase, mode === "list" ? activeClass : inactiveClass)}
        >
          <LayoutList className="size-3.5 shrink-0" aria-hidden="true" />
          <span>List</span>
        </button>
      )}

      {swipeHref && !onChange ? (
        <Link
          href={swipeHref}
          role="tab"
          aria-selected={mode === "swipe"}
          className={cn(pillBase, mode === "swipe" ? activeClass : inactiveClass)}
        >
          <Sparkles className="size-3.5 shrink-0" aria-hidden="true" />
          <span>Swipe</span>
          <span
            className={cn(
              "rounded-pill px-1.5 py-0.5 text-eyebrow font-semibold uppercase tracking-wider leading-none",
              mode === "swipe"
                ? "bg-card text-ink"
                : "bg-accent text-accent-foreground",
            )}
          >
            NEW
          </span>
        </Link>
      ) : (
        <button
          type="button"
          role="tab"
          aria-selected={mode === "swipe"}
          onClick={() => onChange?.("swipe")}
          className={cn(pillBase, mode === "swipe" ? activeClass : inactiveClass)}
        >
          <Sparkles className="size-3.5 shrink-0" aria-hidden="true" />
          <span>Swipe</span>
          <span
            className={cn(
              "rounded-pill px-1.5 py-0.5 text-eyebrow font-semibold uppercase tracking-wider leading-none",
              mode === "swipe"
                ? "bg-card text-ink"
                : "bg-accent text-accent-foreground",
            )}
          >
            NEW
          </span>
        </button>
      )}
    </div>
  );
}
