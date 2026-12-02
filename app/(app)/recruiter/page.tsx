import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import PipelineTable from "@/components/features/PipelineTable";
import { RatingStars } from "@/components/features/RatingStars";
import StatCard from "@/components/features/StatCard";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export const metadata: Metadata = { title: "Recruiter studio" };

const querySchema = z.object({
  org: z.string().uuid().optional().catch(undefined),
});

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type RecruiterStats =
  Database["public"]["Functions"]["recruiter_stats"]["Returns"][number];
type PipelineRow =
  Database["public"]["Functions"]["hiring_pipeline"]["Returns"][number];
type TalentMatch =
  Database["public"]["Functions"]["match_talent_for_job"]["Returns"][number];
type MatchedTalent = {
  match: TalentMatch;
  profile: Pick<
    Database["public"]["Tables"]["profiles"]["Row"],
    "username" | "avatar_url"
  >;
};

function formattedCount(value: number) {
  return value < 10 ? String(value).padStart(2, "0") : String(value);
}

function greetingForNow() {
  const hour = Number(
    new Intl.DateTimeFormat("en-IN", {
      hour: "numeric",
      hour12: false,
      timeZone: "Asia/Kolkata",
    }).format(new Date()),
  ) % 24;

  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function initials(fullName: string) {
  return fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function availableFromLabel(availableFrom: string) {
  const date = new Date(availableFrom);
  if (!Number.isFinite(date.getTime())) return null;

  return `Available from ${new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date)}`;
}

function TalentMatchCard({
  talent,
  currentUserId,
}: {
  talent: MatchedTalent;
  currentUserId: string;
}) {
  const { match, profile } = talent;
  const availabilityLabel =
    match.availability === "available"
      ? "Available now"
      : match.availability === "available_from"
        ? availableFromLabel(match.available_from)
        : "Busy";
  const experienceLabel = `${match.years_experience} ${
    match.years_experience === 1 ? "year" : "years"
  }`;
  const initialsLabel = initials(match.full_name);

  return (
    <article className="flex h-full flex-col rounded-card border border-line bg-card p-4">
      <div className="flex items-center gap-3">
        <Avatar className="size-12">
          <AvatarImage
            src={profile.avatar_url || undefined}
            alt={match.full_name}
          />
          <AvatarFallback>{initialsLabel}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h3 className="text-title font-semibold text-ink">
            {match.full_name}
          </h3>
          <p className="text-meta text-muted">
            {[match.primary_role, match.city]
              .filter((value): value is string => Boolean(value))
              .join(" · ")}
          </p>
        </div>
      </div>

      <p className="mt-4 text-meta text-muted">
        {experienceLabel}
        {availabilityLabel && (
          <>
            {" · "}
            <span className={match.availability === "busy" ? "text-muted" : ""}>
              {availabilityLabel}
            </span>
          </>
        )}
      </p>

      <div className="mt-auto flex gap-2 pt-4">
        <Button asChild variant="secondary" className="min-w-0 flex-1">
          <Link href={`/${profile.username}`}>View profile →</Link>
        </Button>
        {match.profile_id !== currentUserId && (
          <Button
            asChild
            className="flex-1 bg-accent text-accent-foreground hover:bg-accent/90 focus-visible:ring-accent"
          >
            <Link href={`/messages?to=${match.profile_id}`}>Message</Link>
          </Button>
        )}
      </div>
    </article>
  );
}

export default async function RecruiterPage({ searchParams }: PageProps) {
  const query = querySchema.parse(await searchParams);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: memberships, error: membershipsError } = await supabase
    .from("organization_members")
    .select("organization_id, created_at, organizations(id, name, slug)")
    .eq("profile_id", user.id)
    .order("created_at", { ascending: true, nullsFirst: false });

  if (membershipsError) {
    throw new Error(membershipsError.message);
  }

  const availableMemberships = (memberships ?? []).filter(
    (membership) => membership.organizations,
  );
  const selectedMembership =
    (query.org
      ? availableMemberships.find(
          (membership) => membership.organization_id === query.org,
        )
      : undefined) ?? availableMemberships[0];
  const organization = selectedMembership?.organizations;

  if (!selectedMembership || !organization) {
    return (
      <main>
        <Card className="items-center gap-3 p-8 text-center">
          <h1 className="text-h1 font-semibold tracking-tight text-ink">
            Build your next great crew.
          </h1>
          <p className="text-body text-muted">
            Create your studio to post opportunities and review applicants.
          </p>
          <div className="flex flex-col items-center gap-1.5">
            <Button
              type="button"
              disabled
              aria-disabled="true"
              className="bg-accent text-accent-foreground hover:bg-accent/90 focus-visible:ring-accent"
            >
              Create your studio
            </Button>
            <p className="text-meta text-muted">Coming soon</p>
          </div>
        </Card>
      </main>
    );
  }

  const organizationId = selectedMembership.organization_id;
  const [statsResult, pipelineResult, reviewsResult] = await Promise.all([
    supabase.rpc("recruiter_stats", { p_org: organizationId }),
    supabase.rpc("hiring_pipeline", { p_org: organizationId }),
    supabase
      .from("org_reviews")
      .select("communication_rating, payment_rating, environment_rating")
      .eq("organization_id", organizationId),
  ]);

  const orgReviews = reviewsResult.data ?? [];
  const reviewCount = orgReviews.length;
  const orgAvgRating =
    reviewCount > 0
      ? Math.round(
          (orgReviews.reduce(
            (sum, r) =>
              sum +
              (r.communication_rating +
                r.payment_rating +
                r.environment_rating) /
                3,
            0,
          ) /
            reviewCount) *
            10,
        ) / 10
      : 0;

  if (statsResult.error) {
    throw new Error(statsResult.error.message);
  }
  if (pipelineResult.error) {
    throw new Error(pipelineResult.error.message);
  }

  const stats: RecruiterStats | undefined = statsResult.data?.[0];
  if (!stats) {
    throw new Error("Recruiter statistics were not returned.");
  }

  const pipeline: PipelineRow[] = pipelineResult.data ?? [];
  const matches: TalentMatch[] = [];
  const matchedProfileIds = new Set<string>();

  for (const job of pipeline.slice(0, 3)) {
    if (matches.length >= 3) break;

    const { data, error } = await supabase.rpc("match_talent_for_job", {
      p_job: job.job_id,
      p_limit: 3,
    });
    if (error) {
      throw new Error(error.message);
    }

    for (const match of data ?? []) {
      if (matchedProfileIds.has(match.profile_id)) continue;
      matchedProfileIds.add(match.profile_id);
      matches.push(match);
      if (matches.length === 3) break;
    }
  }

  let matchedTalent: MatchedTalent[] = [];
  if (matches.length > 0) {
    const { data: profiles, error: profilesError } = await supabase
      .from("profiles")
      .select("id, username, avatar_url")
      .in(
        "id",
        matches.map((match) => match.profile_id),
      );

    if (profilesError) {
      throw new Error(profilesError.message);
    }

    const profilesById = new Map(
      (profiles ?? []).map((profile) => [profile.id, profile]),
    );
    matchedTalent = matches.flatMap((match) => {
      const profile = profilesById.get(match.profile_id);
      return profile ? [{ match, profile }] : [];
    });
  }

  const greeting = greetingForNow();

  return (
    <main className="space-y-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="space-y-1">
          <h1 className="text-h1 font-semibold tracking-tight text-ink">
            Build your next great crew.
          </h1>
          <p className="text-body text-muted">
            {greeting}, {organization.name}. Here&apos;s your production pulse.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <RatingStars rating={orgAvgRating} count={reviewCount} size="sm" />
            {organization.slug && (
              <Link
                href={`/organizations/${organization.slug}`}
                className="text-meta font-medium text-accent hover:underline outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-control"
              >
                View studio reviews →
              </Link>
            )}
          </div>
        </div>
        <Button
          asChild
          className="bg-accent text-accent-foreground hover:bg-accent/90 focus-visible:ring-accent"
        >
          <Link href="/opportunities/new">+ Post an opportunity</Link>
        </Button>
      </header>

      <section
        aria-label="Recruiter statistics"
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        <StatCard
          label="Active opportunities"
          value={formattedCount(stats.active_opportunities)}
          hint={`Across ${stats.departments_count} departments`}
        />
        <StatCard
          label="Applications received"
          value={formattedCount(stats.applications_received)}
          hint={`${stats.new_this_week} new this week`}
        />
        <StatCard
          label="Shortlisted talent"
          value={formattedCount(stats.shortlisted)}
          hint="Ready for your review"
        />
        <StatCard
          label="Interviews this week"
          value={formattedCount(stats.interviews_this_week)}
          hint={`${stats.interviews_today} scheduled today`}
        />
      </section>

      <PipelineTable rows={pipeline} />

      <section className="space-y-4">
        <header className="space-y-1">
          <h2 className="text-title font-semibold text-ink">
            Talent matched to your projects
          </h2>
          <p className="text-meta text-muted">
            Based on skills, availability and verified project credits — across
            every department.
          </p>
        </header>
        {matchedTalent.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {matchedTalent.map((talent) => (
              <TalentMatchCard
                key={talent.match.profile_id}
                talent={talent}
                currentUserId={user.id}
              />
            ))}
          </div>
        ) : (
          <p className="text-meta text-muted">
            Matches will appear once you have an open opportunity.
          </p>
        )}
      </section>
    </main>
  );
}
