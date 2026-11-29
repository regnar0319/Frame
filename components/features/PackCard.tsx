"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type PackCardProps = {
  credits: number;
  pricePaise: number;
  tagline?: string;
  onSelect?: () => void;
  disabled?: boolean;
};

const numberFormatter = new Intl.NumberFormat("en-IN");
const rupeeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export default function PackCard({
  credits,
  pricePaise,
  tagline,
  onSelect,
  disabled,
}: PackCardProps) {
  const formattedCredits = Number.isFinite(credits)
    ? numberFormatter.format(credits)
    : "—";
  const formattedPrice = Number.isFinite(pricePaise)
    ? rupeeFormatter.format(pricePaise / 100)
    : "—";
  const visibleTagline = tagline?.trim();

  return (
    <Card className="h-full justify-between gap-6 p-5">
      <div className="space-y-1">
        <h3 className="text-title font-semibold text-ink">
          {formattedCredits} credits
        </h3>
        {visibleTagline && (
          <p className="text-meta text-muted">{visibleTagline}</p>
        )}
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-title font-semibold text-ink">{formattedPrice}</p>
        <Button
          disabled={disabled}
          onClick={onSelect}
          type="button"
          variant="outline"
        >
          Select pack →
        </Button>
      </div>
    </Card>
  );
}
