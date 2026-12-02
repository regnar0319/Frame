import Link from "next/link";
import { Card } from "@/components/ui/card";
import VerifiedProductionHouseBadge from "@/components/features/VerifiedProductionHouseBadge";
import { RatingStars } from "@/components/features/RatingStars";
import { formatPay, type JobWithRelations } from "./JobDetail";

type JobListItemProps = {
  href: string;
  job: JobWithRelations;
  selected: boolean;
  orgRating?: { average: number; count: number } | null;
};

function workModeLabel(workMode: JobWithRelations["work_mode"]) {
  switch (workMode) {
    case "on_set":
      return "On set";
    case "hybrid":
      return "Hybrid";
    case "remote":
      return "Remote";
    default:
      return null;
  }
}

export default function JobListItem({
  href,
  job,
  selected,
  orgRating = null,
}: JobListItemProps) {
  const location = [job.city, workModeLabel(job.work_mode)]
    .filter((value): value is string => Boolean(value))
    .join(" · ");

  return (
    <Link
      href={href}
      scroll={false}
      aria-current={selected ? "true" : undefined}
      className="block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
    >
      <Card
        className={`gap-2 p-4 transition-colors ${
          selected
            ? "border-accent bg-accent text-accent-foreground"
            : "border-line bg-card text-ink hover:border-accent"
        }`}
      >
        <h2
          className={`text-title font-semibold ${
            selected ? "text-accent-foreground" : "text-ink"
          }`}
        >
          {job.title}
        </h2>
        <p
          className={`flex flex-wrap items-center gap-x-1 gap-y-1 text-body ${
            selected ? "text-accent-foreground" : "text-ink"
          }`}
        >
          <span className="min-w-0 break-words">{job.organization?.name}</span>
          {job.organization?.is_verified && (
            <VerifiedProductionHouseBadge
              tone={selected ? "inverse" : "default"}
            />
          )}
        </p>
        {location && (
          <p className={`text-meta ${selected ? "text-accent-foreground/90" : "text-muted"}`}>
            {location}
          </p>
        )}
        <p className={`text-meta ${selected ? "text-accent-foreground/90" : "text-ink"}`}>
          {formatPay(job)}
        </p>
        <RatingStars
          rating={orgRating?.average ?? 0}
          count={orgRating?.count ?? 0}
          size="sm"
          inverted={selected}
        />
      </Card>
    </Link>
  );
}
