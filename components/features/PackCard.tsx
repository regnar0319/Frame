"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type PackCardProps = {
  pack: {
    id: number;
    credits: number;
    price_paise: number;
    tagline: string | null;
  };
  onSelect: () => void;
};

const rupeeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export default function PackCard({ pack, onSelect }: PackCardProps) {
  const formattedPrice = rupeeFormatter.format(pack.price_paise / 100);
  const visibleTagline = pack.tagline?.trim();

  return (
    <Card className="h-full justify-between gap-6 p-5">
      <div className="space-y-1">
        <h3 className="text-title font-semibold text-ink">
          {new Intl.NumberFormat("en-IN").format(pack.credits)} credits
        </h3>
        {visibleTagline && (
          <p className="text-meta text-muted">{visibleTagline}</p>
        )}
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-title font-semibold text-ink">{formattedPrice}</p>
        <Button
          onClick={onSelect}
          type="button"
          variant="secondary"
        >
          Select pack →
        </Button>
      </div>
    </Card>
  );
}
