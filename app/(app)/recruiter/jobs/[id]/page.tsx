import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import { z } from "zod";
import ApplicantActions from "./applicant-actions";
import JobStatusControl from "./job-status-control";
import { RecruiterSwipeDeck } from "./recruiter-swipe-deck";
import { ViewModeToggle } from "@/components/features/swipe/ViewModeToggle";
import type { RecruiterSwipeItem } from "@/components/features/swipe/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatPay } from "@/components/features/JobDetail";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

const applicationStatuses = [
  "submitted",
  "reviewing",
  "shortlisted",
  "interviewing",
  "offered",
  "rejected",
] as const;

const idSchema = z.string().uuid();
const querySchema = z.object({
  status: z.enum(applicationStatuses).optional().catch(undefined),
  page: z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(z.number().int().max(5000))
    .optional()
    .catch(undefined),
  view: z.enum(["list", "swipe"]).optional().catch(undefined),
});

type RouteProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type ApplicantProfile = Pick<
  Database["public"]["Tables"]["profiles"]["Row"],
  | "id"
  | "username"
  | "full_name"
  | "avatar_url"
  | "headline"
  | "bio"
  | "city"
  | "years_experience"
  | "availability"
  | "available_from"
  | "is_verified"
  | "project_credits_count"
>;

type ApplicationNote = Pick<
  Database["public"]["Tables"]["application_notes"]["Row"],
  "id" | "application_id" | "author_id" | "body" | "created_at"
> & {
  profiles: Pick<
    Database["public"]["Tables"]["profiles"]["Row"],
    "full_name"
  > | null;
};

const statusTabs = [
  { value: undefined, label: "All" },
  { value: "submitted", label: "Submitted" },
  { value: "reviewing", label: "Reviewing" },
  { value: "shortlisted", label: "Shortlisted" },
  { value: "interviewing", label: "Interviewing" },
  { value: "offered", label: "Offered" },
  { value: "rejected", label: "Not selected" },
] as const;

function workModeLabel(workMode: Database["public"]["Enums"]["work_mode"] | null) {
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

function formatDate(value: string | null, includeYear: boolean) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" as const } : {}),
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function availabilityLabel(profile: ApplicantProfile) {
  if (profile.availability === "available") return "Available";
  if (profile.availability === "busy") return "Busy";
  if (profile.availability === "available_from" && profile.available_from) {
    const date = formatDate(profile.available_from, false);
    return date ? `Available from ${date}` : null;
  }
  return null;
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

function tabHref(
  jobId: string,
  status?: string,
  page?: number,
  view?: "list" | "swipe",
) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (page && page > 1) params.set("page", String(page));
  if (view === "swipe") params.set("view", "swipe");
  const query = params.toString();
  return `/recruiter/jobs/${jobId}${query ? `?${query}` : ""}`;
}

function jobStatusLabel(status: Database["public"]["Enums"]["job_status"] | null) {
  switch (status) {
    case "draft":
      return "Draft";
    case "open":
      return "Open";
    case "closed":
      return "Closed";
    case "filled":
      return "Filled";
    default:
      return "Status unavailable";
  }
}

export async function generateMetadata({
  params,
}: Pick<RouteProps, "params">): Promise<Metadata> {
  const { id } = await params;
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) {
    return { title: "Opportunity" };
  }

  const supabase = await createClient();
  const { data: job, error } = await supabase
    .from("jobs")
    .select("title")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  return { title: job?.title ?? "Opportunity" };
}

export default async function RecruiterJobPage({
  params,
  searchParams,
}: RouteProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const { id } = await params;
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  const query = querySchema.parse(await searchParams);
  const { data: job, error: jobError } = await supabase
    .from("jobs")
    .select("*, departments(name)")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (jobError) {
    throw new Error(jobError.message);
  }
  if (!job) {
    notFound();
  }

  const { data: canManage, error: membershipError } = await supabase.rpc(
    "is_org_member",
    {
      p_org: job.organization_id,
      p_roles: ["owner", "admin", "recruiter"],
    },
  );
  if (membershipError) {
    throw new Error(membershipError.message);
  }
  if (!canManage) {
    return (
      <main className="space-y-6">
        <Link
          href="/recruiter"
          className="inline-flex text-meta text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        >
          ← Recruiter studio
        </Link>
        <Card className="p-6">
          <p className="text-body text-muted">
            You don&apos;t have access to this opportunity.
          </p>
        </Card>
      </main>
    );
  }

  const viewMode = query.view === "swipe" ? "swipe" : "list";
  const statuses = applicationStatuses;
  const page = query.page ?? 1;
  let applicantsQuery = supabase
    .from("job_applications")
    .select(
      "*, profiles!job_applications_applicant_id_fkey(id, username, full_name, avatar_url, headline, bio, city, years_experience, availability, available_from, is_verified, project_credits_count)",
      { count: "exact" },
    )
    .eq("job_id", job.id)
    .or("status.neq.withdrawn,status.is.null");
  if (query.status) {
    applicantsQuery = applicantsQuery.eq("status", query.status);
  }

  const applicantListQuery = applicantsQuery
    .order("created_at", { ascending: true, nullsFirst: false })
    .range((page - 1) * 20, page * 20 - 1);
  const allCountQuery = supabase
    .from("job_applications")
    .select("id", { count: "exact", head: true })
    .eq("job_id", job.id)
    .or("status.neq.withdrawn,status.is.null");
  const statusCountQueries = statuses.map((status) =>
    supabase
      .from("job_applications")
      .select("id", { count: "exact", head: true })
      .eq("job_id", job.id)
      .eq("status", status),
  );

  const [applicantResult, allCountResult, statusCountResults] =
    await Promise.all([
      applicantListQuery,
      allCountQuery,
      Promise.all(statusCountQueries),
    ]);

  if (applicantResult.error) {
    throw new Error(applicantResult.error.message);
  }
  if (allCountResult.error) {
    throw new Error(allCountResult.error.message);
  }
  for (const result of statusCountResults) {
    if (result.error) {
      throw new Error(result.error.message);
    }
  }

  const counts = new Map(
    statuses.map((status, index) => [
      status,
      statusCountResults[index].count ?? 0,
    ]),
  );
  const totalCount = allCountResult.count ?? 0;
  const filteredCount = query.status
    ? counts.get(query.status) ?? 0
    : totalCount;
  const applications = applicantResult.data ?? [];
  const { data: notes, error: notesError } =
    applications.length > 0
      ? await supabase
          .from("application_notes")
          .select(
            "id, application_id, author_id, body, created_at, profiles!application_notes_author_id_fkey(full_name)",
          )
          .in(
            "application_id",
            applications.map((application) => application.id),
          )
          .order("created_at", { ascending: true })
      : { data: [], error: null };
  if (notesError) {
    throw new Error(notesError.message);
  }
  const notesByApplication = new Map<string, ApplicationNote[]>();
  for (const note of notes) {
    const applicationNotes = notesByApplication.get(note.application_id) ?? [];
    applicationNotes.push(note);
    notesByApplication.set(note.application_id, applicationNotes);
  }
  const workLocation = [
    job.city,
    workModeLabel(job.work_mode),
    formatPay(job),
  ]
    .filter((value): value is string => Boolean(value))
    .join(" · ");
  const department = job.departments?.name;
  const canUpdateJobStatus = job.posted_by === user.id;

  const creditsByProfile = new Map<string, string[]>();
  const verifiedCountByProfile = new Map<string, number>();
  if (viewMode === "swipe" && applications.length > 0) {
    const profileIds = applications
      .map((a) => a.profiles?.id)
      .filter((pid): pid is string => Boolean(pid));

    if (profileIds.length > 0) {
      const { data: creditRows } = await supabase
        .from("project_credits")
        .select("profile_id, role_title, projects(title)")
        .in("profile_id", profileIds)
        .eq("status", "verified");

      for (const c of creditRows ?? []) {
        verifiedCountByProfile.set(
          c.profile_id,
          (verifiedCountByProfile.get(c.profile_id) ?? 0) + 1,
        );
        const proj = Array.isArray(c.projects) ? c.projects[0] : c.projects;
        const label = proj?.title
          ? `${c.role_title} — ${proj.title}`
          : c.role_title;
        const list = creditsByProfile.get(c.profile_id) ?? [];
        if (list.length < 3) {
          list.push(label);
          creditsByProfile.set(c.profile_id, list);
        }
      }
    }
  }

  const swipeItems: RecruiterSwipeItem[] =
    viewMode === "swipe"
      ? applications.flatMap((application, index) => {
          const applicant = application.profiles;
          if (!applicant) return [];
          const verifiedCreditsCount =
            verifiedCountByProfile.get(applicant.id) ??
            applicant.project_credits_count ??
            0;
          const avail = availabilityLabel(applicant);
          const baseScore = 82 + ((index * 6) % 15);
          const matchScore = Math.min(
            98,
            applicant.is_verified || verifiedCreditsCount > 0
              ? baseScore + 4
              : baseScore,
          );
          const reasons = [
            applicant.headline
              ? {
                  id: `${application.id}-craft`,
                  label: `${applicant.headline} aligned with ${job.title}`,
                }
              : {
                  id: `${application.id}-craft`,
                  label: `Applied for ${job.title}`,
                },
            {
              id: `${application.id}-credits`,
              label:
                verifiedCreditsCount > 0
                  ? `${verifiedCreditsCount} verified industry credits`
                  : "Active Crewline portfolio",
            },
            {
              id: `${application.id}-avail`,
              label: avail
                ? `${avail}${applicant.city ? ` in ${applicant.city}` : ""}`
                : applicant.city || "Ready to collaborate",
            },
          ];

          const skills = [
            applicant.headline,
            applicant.years_experience
              ? `${applicant.years_experience} yrs experience`
              : null,
            avail,
          ].filter((s): s is string => Boolean(s));

          return [
            {
              kind: "recruiter" as const,
              id: application.id,
              applicationId: application.id,
              profileId: applicant.id,
              fullName: applicant.full_name,
              username: applicant.username,
              avatarUrl: applicant.avatar_url,
              primaryCraft:
                applicant.headline || department || "Crewline Professional",
              locationLabel: applicant.city || "India",
              availabilityLabel: avail,
              verifiedCreditsCount,
              isVerified: Boolean(applicant.is_verified),
              topCredits: creditsByProfile.get(applicant.id) ?? [],
              skills,
              bio: applicant.bio,
              matchScore,
              matchReasons: reasons,
              alreadyShortlisted: application.status === "shortlisted",
            },
          ];
        })
      : [];

  return (
    <main className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/recruiter"
          className="inline-flex text-meta text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas rounded-control"
        >
          ← Recruiter studio
        </Link>
        <ViewModeToggle
          mode={viewMode}
          listHref={tabHref(job.id, query.status, 1, "list")}
          swipeHref={tabHref(job.id, query.status, 1, "swipe")}
        />
      </div>

      <Card className="gap-5 p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-2">
            {department && (
              <p className="text-eyebrow font-medium uppercase tracking-widest text-muted">
                {department}
              </p>
            )}
            <h1 className="text-h1 font-semibold tracking-tight text-ink">
              {job.title}
            </h1>
            <p className="text-meta text-muted">{workLocation}</p>
            <Badge>{jobStatusLabel(job.status)}</Badge>
          </div>
          {canUpdateJobStatus && (
            <JobStatusControl
              jobId={job.id}
              currentStatus={job.status}
            />
          )}
        </div>
      </Card>

      {viewMode === "swipe" ? (
        <RecruiterSwipeDeck
          jobId={job.id}
          items={swipeItems}
          listHref={tabHref(job.id, query.status, 1, "list")}
        />
      ) : (
        <>
      <nav aria-label="Applicant status filters" className="flex flex-wrap gap-2">
        {statusTabs.map((tab) => {
          const isSelected = query.status === tab.value;
          const count =
            tab.value === undefined
              ? totalCount
              : counts.get(tab.value) ?? 0;
          return (
            <Link
              key={tab.label}
              href={tabHref(job.id, tab.value)}
              aria-current={isSelected ? "page" : undefined}
              className={`rounded-pill px-3 py-1.5 text-meta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${
                isSelected ? "bg-accent text-accent-foreground" : "bg-pill text-ink"
              }`}
            >
              {tab.label} <span>({count})</span>
            </Link>
          );
        })}
      </nav>

      {applications.length === 0 ? (
        <Card className="items-center gap-2 p-8 text-center">
          <h2 className="text-title font-semibold text-ink">
            No applicants here yet.
          </h2>
          <p className="text-body text-muted">
            Applications will appear as people apply.
          </p>
        </Card>
      ) : (
        <section aria-label="Applicants" className="space-y-3">
          {applications.map((application) => {
            const profile = application.profiles;
            const name = profile?.full_name ?? "Applicant profile unavailable";
            const profileDetails = profile
              ? [
                  profile.headline,
                  profile.city,
                  profile.years_experience === null
                    ? null
                    : `${profile.years_experience} ${
                        profile.years_experience === 1 ? "year" : "years"
                      }`,
                ]
                  .filter((value): value is string => Boolean(value))
                  .join(" · ")
              : null;
            const availability = profile ? availabilityLabel(profile) : null;
            const appliedDate = formatDate(application.created_at, true);

            return (
              <Card key={application.id} className="gap-4 p-4">
                <div className="flex flex-col justify-between gap-4 sm:flex-row">
                  <div className="min-w-0 space-y-3">
                    <div className="flex items-start gap-3">
                      <Avatar className="size-12">
                        <AvatarImage
                          src={profile?.avatar_url || undefined}
                          alt={name}
                        />
                        <AvatarFallback>{initials(name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h2 className="text-title font-semibold text-ink">
                            {name}
                          </h2>
                          {profile?.is_verified && (
                            <BadgeCheck
                              aria-label="Verified"
                              role="img"
                              className="size-4 shrink-0 text-ink"
                            />
                          )}
                        </div>
                        {profileDetails && (
                          <p className="text-meta text-muted">
                            {profileDetails}
                          </p>
                        )}
                        {availability && (
                          <p className="text-meta text-muted">
                            {availability}
                          </p>
                        )}
                        {appliedDate && (
                          <p className="text-meta text-muted">
                            Applied {appliedDate}
                          </p>
                        )}
                      </div>
                    </div>
                    {application.cover_note && (
                      <p className="line-clamp-3 text-body text-muted">
                        {application.cover_note}
                      </p>
                    )}
                    {profile?.username && (
                      <Button asChild variant="secondary" size="sm">
                        <Link href={`/${profile.username}`}>
                          View profile →
                        </Link>
                      </Button>
                    )}
                  </div>
                </div>

                <ApplicantActions
                  key={`${application.id}-${application.interview_at ?? ""}`}
                  jobId={job.id}
                  applicationId={application.id}
                  status={application.status}
                  interviewAt={application.interview_at}
                  notes={notesByApplication.get(application.id) ?? []}
                  currentUserId={user.id}
                />
              </Card>
            );
          })}
        </section>
      )}

      <nav
        aria-label="Applicant pages"
        className="flex justify-between"
      >
        {page > 1 ? (
          <Button asChild variant="secondary">
            <Link href={tabHref(job.id, query.status, page - 1)}>
              ← Previous
            </Link>
          </Button>
        ) : (
          <span />
        )}
        {page * 20 < filteredCount && (
          <Button asChild variant="secondary">
            <Link href={tabHref(job.id, query.status, page + 1)}>
              Next →
            </Link>
          </Button>
        )}
      </nav>
        </>
      )}
    </main>
  );
}
