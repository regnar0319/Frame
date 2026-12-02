"use client";

import * as React from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

type BaseProps = {
  size?: "sm" | "md";
  className?: string;
};

type ReadOnlyRatingProps = BaseProps & {
  onChange?: undefined;
  rating: number;
  count?: number;
  showEmptyText?: boolean;
  inverted?: boolean;
};

type InteractiveRatingProps = BaseProps & {
  onChange: (value: number) => void;
  value: number;
  label: string;
  disabled?: boolean;
};

export type RatingStarsProps = ReadOnlyRatingProps | InteractiveRatingProps;

const STARS = [1, 2, 3, 4, 5] as const;

export function RatingStars(props: RatingStarsProps) {
  const iconSize = props.size === "sm" ? "size-3.5" : "size-4";

  if (props.onChange !== undefined) {
    const { value, onChange, label, disabled = false, className } = props;

    function handleKeyDown(
      event: React.KeyboardEvent<HTMLButtonElement>,
      star: number,
    ) {
      if (disabled) return;
      if (event.key === "ArrowRight" || event.key === "ArrowUp") {
        event.preventDefault();
        onChange(Math.min(5, star + 1));
      } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
        event.preventDefault();
        onChange(Math.max(1, star - 1));
      }
    }

    return (
      <div
        role="radiogroup"
        aria-label={label}
        className={cn("inline-flex items-center gap-1", className)}
      >
        {STARS.map((star) => {
          const filled = star <= value;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={value === star}
              aria-label={`${star} out of 5 stars`}
              disabled={disabled}
              onClick={() => onChange(star)}
              onKeyDown={(e) => handleKeyDown(e, star)}
              className={cn(
                "rounded-control p-0.5 transition-transform hover:scale-110 outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:pointer-events-none disabled:opacity-50",
                filled ? "text-accent" : "text-muted",
              )}
            >
              <Star
                className={cn(
                  iconSize,
                  filled ? "fill-accent text-accent" : "text-muted",
                )}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    );
  }

  const {
    rating,
    count,
    showEmptyText = true,
    inverted = false,
    className,
  } = props;

  if (count === 0 && showEmptyText) {
    return (
      <span
        className={cn(
          "text-meta",
          inverted ? "text-accent-foreground/90" : "text-muted",
          className,
        )}
      >
        No reviews yet
      </span>
    );
  }

  const rounded = Math.round(rating);

  return (
    <div
      className={cn("inline-flex items-center gap-1.5", className)}
      aria-label={
        typeof count === "number"
          ? `Rated ${rating.toFixed(1)} out of 5 from ${count} reviews`
          : `Rated ${rating.toFixed(1)} out of 5`
      }
    >
      <div className="inline-flex items-center gap-0.5" aria-hidden="true">
        {STARS.map((star) => {
          const filled = star <= rounded;
          return (
            <Star
              key={star}
              className={cn(
                iconSize,
                inverted
                  ? filled
                    ? "fill-accent-foreground text-accent-foreground"
                    : "text-accent-foreground/40"
                  : filled
                    ? "fill-accent text-accent"
                    : "text-muted/40",
              )}
            />
          );
        })}
      </div>
      <span
        className={cn(
          "text-meta font-medium",
          inverted ? "text-accent-foreground" : "text-ink",
        )}
      >
        {rating.toFixed(1)}
      </span>
      {typeof count === "number" && (
        <span
          className={cn(
            "text-meta",
            inverted ? "text-accent-foreground/90" : "text-muted",
          )}
        >
          ({count})
        </span>
      )}
    </div>
  );
}
