import { BadgeCheck } from "lucide-react";

type VerifiedProductionHouseBadgeProps = {
  tone?: "default" | "inverse";
};

export default function VerifiedProductionHouseBadge({
  tone = "default",
}: VerifiedProductionHouseBadgeProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-pill px-2 py-0.5 text-meta ${
        tone === "inverse" ? "bg-card text-ink" : "bg-pill text-ink"
      }`}
    >
      <BadgeCheck aria-hidden="true" className="size-3" />
      <span>Verified Production House</span>
    </span>
  );
}
