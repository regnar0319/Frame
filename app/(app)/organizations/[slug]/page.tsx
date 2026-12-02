import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ExternalLink, MapPin } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatPay } from "@/components/features/JobDetail";
import VerifiedProductionHouseBadge from "@/components/features/VerifiedProductionHouseBadge";
import { RatingStars } from "@/components/features/RatingStars";
import { ReviewForm } from "@/components/features/ReviewForm";
import { createClient } from "@/lib/supabase/server";
import type { Row } from "@/lib/queries";

type PageProps = {
  params: Promise<{ slug: string }>;
};

type OrganizationJob = Pick<
  Row<"jobs">,
  | "id"
  | "title"
  | "city"
  | "work_mode"
  | "compensation"
  | "pay_min"
  | "pay_max"
  | "pay_unit"
>;

function workModeLabel(workMode: OrganizationJob["work_mode"]) {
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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "O";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: organization, error } = await supabase
    .from("organizations")
    .select("name")
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return {
    title: organization?.name ?? "Production House",
  };
}

export default async function OrganizationPage({ params }: PageProps) {
  const { slug } = await params;
  const supabase = await createClient();

  const [orgResult, authResult] = await Promise.all([
    supabase
      .from("organizations")
      .select(
        "id, name, slug, logo_url, about, website, city, state, is_verified",
      )
      .eq("slug", slug)
      .maybeSingle(),
    supabase.auth.getUser(),
  ]);

  if (orgResult.error) {
    throw new Error(orgResult.error.message);
  }
  if (authResult.error) {
    throw new Error(authResult.error.message);
  }

  const org = orgResult.data;
  if (!org) {
    notFound();
  }

  const user = authResult.data.user;
  let canRequestVerification = false;
  if (user && !org.is_verified) {
    const { data: membership, error: membershipError } = await supabase
      .from("organization_members")
      .select("role")
      .eq("organization_id", org.id)
      .eq("profile_id", user.id)
      .maybeSingle();

    if (membershipError) {
      throw new Error(membershipError.message);
    }

    canRequestVerification =
      membership?.role === "owner" || membership?.role === "admin";
  }

  const [reviewsRes, jobsRes, projectsRes] = await Promise.all([
    supabase
      .from("org_reviews")
      .select(
        `
        id,
        reviewer_id,
        communication_rating,
        payment_rating,
        environment_rating,
        comment,
        created_at,
        reviewer:profiles!org_reviews_reviewer_id_fkey (
          id,
          full_name,
          username,
          avatar_url,
          primary_role
        )
      `,
      )
      .eq("organization_id", org.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("jobs")
        .select(
          "id, title, city, work_mode, compensation, pay_min, pay_max, pay_unit",
        )
      .eq("organization_id", org.id)
      .eq("status", "open")
      .order("created_at", { ascending: false })
        .limit(10),
    supabase
      .from("projects")
      .select("id, title, type, city, state, status")
      .eq("organization_id", org.id)
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  if (jobsRes.error) {
    throw new Error(jobsRes.error.message);
  }

  const reviews = (reviewsRes.data ?? []).map((row) => {
    const reviewer = Array.isArray(row.reviewer)
      ? row.reviewer[0]
      : row.reviewer;
    return {
      id: row.id,
      reviewerId: row.reviewer_id,
      communication: row.communication_rating,
      payment: row.payment_rating,
      environment: row.environment_rating,
      overall: roundOneDecimal(
        (row.communication_rating +
          row.payment_rating +
          row.environment_rating) /
          3,
      ),
      comment: row.comment,
      createdAt: row.created_at,
      reviewer: reviewer
        ? {
            id: reviewer.id,
            fullName: reviewer.full_name,
            username: reviewer.username,
            avatarUrl: reviewer.avatar_url,
            primaryRole: reviewer.primary_role,
          }
        : null,
    };
  });

  const reviewCount = reviews.length;
  const totals = reviews.reduce(
    (acc, r) => ({
      communication: acc.communication + r.communication,
      payment: acc.payment + r.payment,
      environment: acc.environment + r.environment,
    }),
    { communication: 0, payment: 0, environment: 0 },
  );

  const avgCommunication =
    reviewCount > 0 ? roundOneDecimal(totals.communication / reviewCount) : 0;
  const avgPayment =
    reviewCount > 0 ? roundOneDecimal(totals.payment / reviewCount) : 0;
  const avgEnvironment =
    reviewCount > 0 ? roundOneDecimal(totals.environment / reviewCount) : 0;
  const avgOverall =
    reviewCount > 0
      ? roundOneDecimal(
          (totals.communication + totals.payment + totals.environment) /
            (reviewCount * 3),
        )
      : 0;

  const hasReviewed = Boolean(
    user && reviews.some((r) => r.reviewerId === user.id),
  );
  const location = [org.city, org.state].filter(Boolean).join(", ");
  const openJobs: OrganizationJob[] = jobsRes.data ?? [];
  const publishedProjects = projectsRes.data ?? [];

  return (
    <main className="mx-auto w-full max-w-5xl space-y-8">
      {/* Organization Hero Header */}
      <header className="rounded-card bg-feature-gradient p-6 text-accent-foreground sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <Avatar className="size-16 shrink-0 border border-accent-foreground/20">
              {org.logo_url && <AvatarImage src={org.logo_url} alt={org.name} />}
              <AvatarFallback className="bg-card text-title font-semibold text-ink">
                {getInitials(org.name)}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-eyebrow uppercase tracking-widest text-accent-foreground/70">
                Production House &amp; Studio
              </p>

              {/* Title row leaves clean space for Verified Production House badge */}
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-h1 font-semibold tracking-tight text-accent-foreground">
                  {org.name}
                </h1>
                {org.is_verified && <VerifiedProductionHouseBadge />}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-meta text-accent-foreground/90">
                {location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                    {location}
                  </span>
                )}
                <RatingStars
                  rating={avgOverall}
                  count={reviewCount}
                  inverted
                />
              </div>
            </div>
          </div>

          {org.website && /^https?:\/\//i.test(org.website) && (
            <a
              href={org.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-control bg-card px-3.5 py-2 text-meta font-medium text-ink transition-colors hover:bg-pill outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span>Website</span>
              <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
            </a>
          )}
        </div>

        {org.about && (
          <p className="mt-5 max-w-3xl text-body text-accent-foreground/90">
            {org.about}
          </p>
        )}
      </header>

      {canRequestVerification && (
        <Card className="gap-3 rounded-card border border-line bg-pill p-6 text-ink">
          <h2 className="text-title font-semibold text-ink">Get verified</h2>
          <p className="text-body text-muted">
            Verified studios earn a Verified Production House badge on their
            opportunities.
          </p>
          <Button asChild variant="secondary" className="w-fit">
            <Link href={`/organizations/${org.slug}/verify`}>
              Request verification →
            </Link>
          </Button>
        </Card>
      )}

      {/* Rating Breakdown Summary */}
      <section
        aria-labelledby="ratings-summary-heading"
        className="rounded-card border border-line bg-card p-6 text-ink"
      >
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <p className="text-eyebrow uppercase tracking-widest text-muted">
              Crew Reputation
            </p>
            <h2
              id="ratings-summary-heading"
              className="text-title font-semibold text-ink"
            >
              Ratings &amp; reviews
            </h2>
            <div className="pt-1">
              <RatingStars rating={avgOverall} count={reviewCount} />
            </div>
          </div>

          <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-3 md:max-w-xl">
            <div className="rounded-control border border-line bg-canvas p-3.5">
              <p className="text-meta text-muted">Communication</p>
              <p className="mt-1 text-title font-semibold text-ink">
                {reviewCount > 0 ? `${avgCommunication.toFixed(1)} / 5` : "—"}
              </p>
            </div>
            <div className="rounded-control border border-line bg-canvas p-3.5">
              <p className="text-meta text-muted">Payment reliability</p>
              <p className="mt-1 text-title font-semibold text-ink">
                {reviewCount > 0 ? `${avgPayment.toFixed(1)} / 5` : "—"}
              </p>
            </div>
            <div className="rounded-control border border-line bg-canvas p-3.5">
              <p className="text-meta text-muted">Set environment</p>
              <p className="mt-1 text-title font-semibold text-ink">
                {reviewCount > 0 ? `${avgEnvironment.toFixed(1)} / 5` : "—"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Open Opportunities & Projects (if any) */}
      {(openJobs.length > 0 || publishedProjects.length > 0) && (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {openJobs.length > 0 && (
            <div className="space-y-3 rounded-card border border-line bg-card p-5 text-ink">
              <h2 className="text-title font-semibold text-ink">
                Open opportunities ({openJobs.length})
              </h2>
              <ul className="space-y-2">
                {openJobs.map((job) => {
                  const details = [job.city, workModeLabel(job.work_mode)]
                    .filter((value): value is string => Boolean(value))
                    .join(" · ");

                  return (
                    <li key={job.id}>
                      <Link
                        href={`/opportunities?job=${job.id}`}
                        className="flex items-center justify-between gap-3 rounded-control border border-line bg-canvas px-3.5 py-2.5 text-body font-medium text-ink transition-colors hover:bg-pill outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">{job.title}</span>
                          <span className="mt-1 block text-meta text-muted">
                            {details || "Location not listed"}
                          </span>
                          <span className="mt-1 block text-meta text-ink">
                            {formatPay(job)}
                          </span>
                        </span>
                        <ArrowRight
                          className="size-4 shrink-0 text-muted"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {publishedProjects.length > 0 && (
            <div className="space-y-3 rounded-card border border-line bg-card p-5 text-ink">
              <h2 className="text-title font-semibold text-ink">
                Projects ({publishedProjects.length})
              </h2>
              <ul className="space-y-2">
                {publishedProjects.map((project) => (
                  <li key={project.id}>
                    <Link
                      href={`/projects/${project.id}`}
                      className="flex items-center justify-between rounded-control border border-line bg-canvas px-3.5 py-2.5 text-body font-medium text-ink transition-colors hover:bg-pill outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <span className="truncate">{project.title}</span>
                      <ArrowRight
                        className="size-4 shrink-0 text-muted"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Review Submission Form */}
      <section aria-label="Submit a review">
        {!user ? (
          <div className="flex flex-col items-start justify-between gap-4 rounded-card border border-line bg-card p-6 text-ink sm:flex-row sm:items-center">
            <div>
              <h3 className="text-title font-semibold text-ink">
                Worked with {org.name}?
              </h3>
              <p className="text-meta text-muted">
                Sign in to share your crew rating and feedback.
              </p>
            </div>
            <Button
              asChild
              className="rounded-control bg-accent text-accent-foreground hover:bg-accent/90 focus-visible:ring-accent"
            >
              <Link href={`/login?next=/organizations/${org.slug}`}>
                Sign in to review
              </Link>
            </Button>
          </div>
        ) : hasReviewed ? (
          <div className="rounded-card border border-line bg-card p-5 text-ink">
            <p className="text-body font-medium text-ink">
              You have already reviewed {org.name}.
            </p>
            <p className="mt-0.5 text-meta text-muted">
              Each crew member can submit one review per organization.
            </p>
          </div>
        ) : (
          <ReviewForm organizationId={org.id} />
        )}
      </section>

      {/* Reviews List */}
      <section aria-labelledby="reviews-list-heading" className="space-y-4">
        <h2
          id="reviews-list-heading"
          className="text-title font-semibold text-ink"
        >
          Crew reviews ({reviewCount})
        </h2>

        {reviews.length === 0 ? (
          <div className="rounded-card border border-line bg-card p-8 text-center text-body text-muted">
            No reviews yet. Be the first crew member to share your experience.
          </div>
        ) : (
          <div className="space-y-3">
            {reviews.map((review) => {
              const reviewerName =
                review.reviewer?.fullName ?? "Crewline Member";
              const reviewerHref = review.reviewer?.username
                ? `/${review.reviewer.username}`
                : null;

              return (
                <article
                  key={review.id}
                  className="space-y-3 rounded-card border border-line bg-card p-5 text-ink"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar className="size-10 shrink-0">
                        {review.reviewer?.avatarUrl && (
                          <AvatarImage
                            src={review.reviewer.avatarUrl}
                            alt={reviewerName}
                          />
                        )}
                        <AvatarFallback className="bg-pill text-meta font-medium text-ink">
                          {getInitials(reviewerName)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        {reviewerHref ? (
                          <Link
                            href={reviewerHref}
                            className="text-body font-semibold text-ink hover:underline outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-control"
                          >
                            {reviewerName}
                          </Link>
                        ) : (
                          <p className="text-body font-semibold text-ink">
                            {reviewerName}
                          </p>
                        )}
                        <p className="text-meta text-muted">
                          {[
                            review.reviewer?.primaryRole,
                            formatDate(review.createdAt),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                    </div>

                    <RatingStars rating={review.overall} size="sm" />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-pill bg-pill px-2.5 py-1 text-meta text-ink">
                      Communication: {review.communication}/5
                    </span>
                    <span className="rounded-pill bg-pill px-2.5 py-1 text-meta text-ink">
                      Payment: {review.payment}/5
                    </span>
                    <span className="rounded-pill bg-pill px-2.5 py-1 text-meta text-ink">
                      Set environment: {review.environment}/5
                    </span>
                  </div>

                  {review.comment && (
                    <p className="whitespace-pre-wrap text-body text-ink">
                      {review.comment}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
