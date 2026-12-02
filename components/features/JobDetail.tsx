import Link from "next/link";
import type { Row } from "@/lib/queries";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import VerifiedProductionHouseBadge from "@/components/features/VerifiedProductionHouseBadge";
import { RatingStars } from "@/components/features/RatingStars";
import ApplyButton from "@/app/(app)/opportunities/apply-button";

export type JobWithRelations = Row<"jobs"> & {
  organization:
    | (Pick<Row<"organizations">, "name" | "is_verified"> & {
        slug?: string | null;
      })
    | null;
  department: Pick<Row<"departments">, "name"> | null;
  project: Pick<Row<"projects">, "title" | "type"> | null;
};

export function formatPay(
  job: Pick<
    Row<"jobs">,
    "compensation" | "pay_min" | "pay_max" | "pay_unit"
  >,
) {
  if (job.compensation === "unpaid") {
    return "Unpaid";
  }

  const formatRupees = (value: number) =>
    `₹${new Intl.NumberFormat("en-IN", {
      maximumFractionDigits: 0,
    }).format(value)}`;
  let range: string;

  if (job.pay_min !== null && job.pay_max !== null) {
    range =
      job.pay_min === job.pay_max
        ? formatRupees(job.pay_min)
        : `${formatRupees(job.pay_min)} – ${formatRupees(job.pay_max)}`;
  } else if (job.pay_min !== null) {
    range = formatRupees(job.pay_min);
  } else if (job.pay_max !== null) {
    range = formatRupees(job.pay_max);
  } else {
    return "Pay not listed";
  }

  return job.pay_unit ? `${range} / ${job.pay_unit}` : range;
}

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

function payTypeLabel(payUnit: JobWithRelations["pay_unit"]) {
  switch (payUnit) {
    case "project":
      return "Project fee";
    case "day":
      return "Daily rate";
    case "month":
      return "Monthly salary";
    case "hour":
      return "Hourly rate";
    default:
      return null;
  }
}

function engagementLabel(engagement: JobWithRelations["engagement"]) {
  switch (engagement) {
    case "contract":
      return "Contract";
    case "full_time":
      return "Full-time";
    case "freelance":
      return "Freelance";
    case "internship":
      return "Internship";
    default:
      return null;
  }
}

function compensationLabel(compensation: JobWithRelations["compensation"]) {
  switch (compensation) {
    case "paid":
      return "Paid project";
    case "stipend":
      return "Stipend";
    case "deferred":
      return "Deferred";
    case "unpaid":
      return "Unpaid";
    default:
      return null;
  }
}

function postedLabel(createdAt: string | null) {
  if (!createdAt) return null;
  const createdTime = new Date(createdAt).getTime();
  if (!Number.isFinite(createdTime)) return null;
  const days = Math.max(0, Math.floor((Date.now() - createdTime) / 86_400_000));
  if (days === 0) return "Posted today";
  if (days === 1) return "Posted 1 day ago";
  return `Posted ${days} days ago`;
}

function startDateLabel(startDate: string | null) {
  if (!startDate) return null;
  const date = new Date(`${startDate}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime())) return null;
  return `Starts ${new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date)}`;
}

type JobDetailProps = {
  job: JobWithRelations;
  initialApplied: boolean;
  isMock?: boolean;
  orgRating?: { average: number; count: number } | null;
};

export default function JobDetail({
  job,
  initialApplied,
  isMock = false,
  orgRating = null,
}: JobDetailProps) {
  const eyebrow = [
    job.department?.name,
    job.project_id && job.project ? job.project.title : null,
  ]
    .filter((value): value is string => Boolean(value))
    .join(" / ");
  const workLocation = [workModeLabel(job.work_mode), job.city]
    .filter((value): value is string => Boolean(value))
    .join(" · ");
  const payDetails = [
    payTypeLabel(job.pay_unit),
    engagementLabel(job.engagement),
    startDateLabel(job.start_date),
  ].filter((value): value is string => Boolean(value));
  const posted = postedLabel(job.created_at);
  const requirements = job.requirements ?? [];

  return (
    <Card className="gap-5 p-6">
      {eyebrow && (
        <p className="text-eyebrow font-medium uppercase tracking-widest text-muted">
          {eyebrow}
        </p>
      )}

      <div className="space-y-2">
        <h2 className="text-h1 font-semibold tracking-tight text-ink">
          {job.title}
        </h2>
        <p className="flex flex-wrap items-center gap-1.5 text-meta text-muted">
          {job.organization?.slug ? (
            <Link
              href={`/organizations/${job.organization.slug}`}
              className="font-medium text-ink hover:text-accent hover:underline outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-control"
            >
              {job.organization.name}
            </Link>
          ) : (
            <span>{job.organization?.name}</span>
          )}
          {job.organization?.is_verified && (
            <VerifiedProductionHouseBadge />
          )}
          {posted && <span>· {posted}</span>}
        </p>
        <RatingStars
          rating={orgRating?.average ?? 0}
          count={orgRating?.count ?? 0}
          size="sm"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {compensationLabel(job.compensation) && (
          <Badge>{compensationLabel(job.compensation)}</Badge>
        )}
        {workLocation && <Badge>{workLocation}</Badge>}
        {job.duration_text && <Badge>{job.duration_text}</Badge>}
      </div>

      <div className="space-y-1">
        <p className="text-title font-semibold text-ink">{formatPay(job)}</p>
        {payDetails.length > 0 && (
          <p className="text-meta text-muted">{payDetails.join(" · ")}</p>
        )}
      </div>

      {job.tagline && (
        <p className="text-title font-semibold text-ink">{job.tagline}</p>
      )}
      {job.description && (
        <p className="text-body text-muted">{job.description}</p>
      )}

      {requirements.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-eyebrow font-medium uppercase tracking-widest text-ink">
            WHAT YOU BRING
          </h3>
          <ul className="list-disc space-y-1 pl-5 text-body text-ink">
            {requirements.map((requirement, index) => (
              <li key={`${index}-${requirement}`}>{requirement}</li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <ApplyButton
          jobId={job.id}
          initialApplied={initialApplied}
          canApply={job.status === "open" && !isMock}
        />
        <Button
          type="button"
          variant="secondary"
          disabled
          aria-disabled="true"
          title="Coming soon"
        >
          Message recruiter
          <span className="text-meta text-muted">Coming soon</span>
        </Button>
      </div>
    </Card>
  );
}
