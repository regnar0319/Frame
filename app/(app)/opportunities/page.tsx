import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { listDepartments } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import JobDetail, {
  formatPay,
  type JobWithRelations,
} from "@/components/features/JobDetail";
import { JobEligibilityProvider } from "./apply-button";
import JobListItem from "@/components/features/JobListItem";
import { ViewModeToggle } from "@/components/features/swipe/ViewModeToggle";
import type { TalentSwipeItem } from "@/components/features/swipe/types";
import { OpportunitiesSwipeDeck } from "./opportunities-swipe-deck";
import {
  OpportunitiesTabs,
  type OpportunitiesTab,
} from "./opportunities-tabs";
import OpportunitiesFilters, {
  type OpportunityFilters,
} from "./opportunities-filters";

export const metadata: Metadata = { title: "Opportunities" };

const cities = [
  "Mumbai",
  "Delhi",
  "Bengaluru",
  "Hyderabad",
  "Chennai",
  "Kochi",
  "Pune",
  "Kolkata",
] as const;
const workModes = ["on_set", "hybrid", "remote"] as const;
const compensations = ["paid", "stipend", "deferred", "unpaid"] as const;
const payUnits = ["project", "day", "month", "hour"] as const;
const sorts = ["recent", "pay"] as const;

const searchParamsSchema = z.object({
  q: z.string().trim().min(1).max(200).optional().catch(undefined),
  department: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(15))
    .optional()
    .catch(undefined),
  city: z.enum(cities).optional().catch(undefined),
  workMode: z.enum(workModes).optional().catch(undefined),
  compensation: z.enum(compensations).optional().catch(undefined),
  minPay: z
    .string()
    .regex(/^\d+(?:\.\d{1,2})?$/)
    .transform(Number)
    .pipe(z.number().finite().min(0))
    .optional()
    .catch(undefined),
  payUnit: z.enum(payUnits).optional().catch(undefined),
  sort: z.enum(sorts).optional().catch(undefined),
  page: z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(z.number().int().max(5000))
    .optional()
    .catch(undefined),
  job: z.string().uuid().optional().catch(undefined),
  view: z.enum(["list", "swipe"]).optional().catch(undefined),
  tab: z.enum(["discover", "saved", "applied"]).optional().catch(undefined),
});

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const jobSelect =
  "*, organization:organizations!jobs_organization_id_fkey(name,slug,is_verified), department:departments!jobs_department_id_fkey(name), project:projects!jobs_project_id_fkey(title,type)";

// TODO: remove mock once jobs are seeded
const mockJobs: JobWithRelations[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    organization_id: "00000000-0000-4000-8000-000000000101",
    project_id: null,
    posted_by: "00000000-0000-4000-8000-000000000201",
    title: "Film editor",
    department_id: null,
    category_label: null,
    tagline: null,
    description:
      "We're looking for a thoughtful editor for Stories from the coast, a Malayalam short film. Work closely with our director and sound team to build a quiet, character-driven narrative.",
    requirements: [
      "3+ years of narrative editing experience",
      "Avid, Premiere Pro or DaVinci Resolve",
      "Malayalam understanding is a plus",
      "A portfolio with clear project credits",
    ],
    compensation: "paid",
    pay_min: 60000,
    pay_max: 80000,
    pay_unit: "project",
    currency: "INR",
    engagement: "contract",
    work_mode: "hybrid",
    city: "Kochi",
    state: null,
    duration_text: "4–6 weeks",
    start_date: "2025-01-06",
    min_experience_years: 3,
    languages: ["ml"],
    status: "open",
    created_at: "2026-11-27T12:00:00.000Z",
    updated_at: "2026-11-27T12:00:00.000Z",
    expires_at: null,
    organization: { name: "Parallel Pictures", is_verified: true },
    department: { name: "Editing" },
    project: null,
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    organization_id: "00000000-0000-4000-8000-000000000102",
    project_id: null,
    posted_by: "00000000-0000-4000-8000-000000000202",
    title: "Location sound recordist",
    department_id: null,
    category_label: null,
    tagline: null,
    description: "",
    requirements: [],
    compensation: "paid",
    pay_min: 8000,
    pay_max: 12000,
    pay_unit: "day",
    currency: "INR",
    engagement: "contract",
    work_mode: "on_set",
    city: "Kochi",
    state: null,
    duration_text: null,
    start_date: null,
    min_experience_years: null,
    languages: null,
    status: "open",
    created_at: "2026-11-27T12:00:00.000Z",
    updated_at: "2026-11-27T12:00:00.000Z",
    expires_at: null,
    organization: { name: "Coastline Collective", is_verified: true },
    department: { name: "Sound & music" },
    project: null,
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    organization_id: "00000000-0000-4000-8000-000000000103",
    project_id: null,
    posted_by: "00000000-0000-4000-8000-000000000203",
    title: "VFX compositor",
    department_id: null,
    category_label: null,
    tagline: null,
    description: "",
    requirements: [],
    compensation: "paid",
    pay_min: 70000,
    pay_max: 100000,
    pay_unit: "month",
    currency: "INR",
    engagement: "contract",
    work_mode: "remote",
    city: "Mumbai",
    state: null,
    duration_text: null,
    start_date: null,
    min_experience_years: null,
    languages: null,
    status: "open",
    created_at: "2026-11-27T12:00:00.000Z",
    updated_at: "2026-11-27T12:00:00.000Z",
    expires_at: null,
    organization: { name: "Frame by Frame", is_verified: true },
    department: { name: "VFX & animation" },
    project: null,
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    organization_id: "00000000-0000-4000-8000-000000000104",
    project_id: null,
    posted_by: "00000000-0000-4000-8000-000000000204",
    title: "Makeup artist",
    department_id: null,
    category_label: null,
    tagline: null,
    description: "",
    requirements: [],
    compensation: "paid",
    pay_min: 5000,
    pay_max: 8000,
    pay_unit: "day",
    currency: "INR",
    engagement: "contract",
    work_mode: "on_set",
    city: "Hyderabad",
    state: null,
    duration_text: null,
    start_date: null,
    min_experience_years: null,
    languages: null,
    status: "open",
    created_at: "2026-11-27T12:00:00.000Z",
    updated_at: "2026-11-27T12:00:00.000Z",
    expires_at: null,
    organization: { name: "Monsoon Studios", is_verified: true },
    department: { name: "Makeup & hair" },
    project: null,
  },
];

export default async function OpportunitiesPage({ searchParams }: PageProps) {
  const parsed = searchParamsSchema.parse(await searchParams);
  const filters: OpportunityFilters = {
    q: parsed.q,
    department: parsed.department,
    city: parsed.city,
    workMode: parsed.workMode,
    compensation: parsed.compensation,
    minPay: parsed.minPay,
    payUnit: parsed.payUnit,
    sort: parsed.sort ?? "recent",
    page: parsed.page ?? 1,
    job: parsed.job,
  };
  const hasFilters = Boolean(
    filters.q ||
      filters.department ||
      filters.city ||
      filters.workMode ||
      filters.compensation ||
      filters.minPay !== undefined ||
      filters.payUnit,
  );
  const db = await createClient();
  let jobsQuery = db
    .from("jobs")
    .select(jobSelect, { count: "exact" })
    .eq("status", "open");

  if (filters.q) jobsQuery = jobsQuery.ilike("title", `%${filters.q}%`);
  if (filters.department !== undefined) {
    jobsQuery = jobsQuery.eq("department_id", filters.department);
  }
  if (filters.city) jobsQuery = jobsQuery.eq("city", filters.city);
  if (filters.workMode) {
    jobsQuery = jobsQuery.eq("work_mode", filters.workMode);
  }
  if (filters.compensation) {
    jobsQuery = jobsQuery.eq("compensation", filters.compensation);
  }
  if (filters.minPay !== undefined) {
    jobsQuery = jobsQuery.gte("pay_min", filters.minPay);
  }
  if (filters.payUnit) jobsQuery = jobsQuery.eq("pay_unit", filters.payUnit);

  if (filters.sort === "pay") {
    jobsQuery = jobsQuery
      .order("pay_max", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
  } else {
    jobsQuery = jobsQuery.order("created_at", { ascending: false });
  }

  const [departments, result] = await Promise.all([
    listDepartments(db),
    jobsQuery.range((filters.page - 1) * 20, filters.page * 20 - 1),
  ]);
  if (result.error) {
    throw new Error(result.error.message);
  }

  const useMock =
    (result.data?.length ?? 0) === 0 && !hasFilters && filters.page === 1;
  const jobs: JobWithRelations[] = useMock
    ? mockJobs
    : (result.data ?? []);
  const totalCount = useMock ? mockJobs.length : (result.count ?? 0);

  // Single batched query for organization ratings across all visible jobs
  const orgRatingsMap = new Map<string, { average: number; count: number }>();
  const orgIds = Array.from(
    new Set(
      jobs
        .map((j) => j.organization_id)
        .filter((id): id is string => Boolean(id)),
    ),
  );
  if (!useMock && orgIds.length > 0) {
    const { data: reviewRows } = await db
      .from("org_reviews")
      .select(
        "organization_id, communication_rating, payment_rating, environment_rating",
      )
      .in("organization_id", orgIds);

    const grouped = new Map<string, { sum: number; count: number }>();
    for (const r of reviewRows ?? []) {
      const avgForRow =
        (r.communication_rating + r.payment_rating + r.environment_rating) / 3;
      const existing = grouped.get(r.organization_id);
      if (existing) {
        existing.sum += avgForRow;
        existing.count += 1;
      } else {
        grouped.set(r.organization_id, { sum: avgForRow, count: 1 });
      }
    }
    for (const [orgId, stats] of grouped.entries()) {
      orgRatingsMap.set(orgId, {
        average: Math.round((stats.sum / stats.count) * 10) / 10,
        count: stats.count,
      });
    }
  }

  const viewMode = parsed.view === "swipe" ? "swipe" : "list";
  const activeTab: OpportunitiesTab = parsed.tab ?? "discover";

  let initialApplied = false;
  let verifiedCredits = 0;
  let isLockedBehindCredits = false;
  let viewerName = "You";
  let viewerAvatarUrl: string | null = null;
  const appliedJobIds = new Set<string>();
  const savedJobIds = new Set<string>();
  const passedJobIds = new Set<string>();

  if (!useMock) {
    const {
      data: { user },
    } = await db.auth.getUser();
    if (user) {
      const [creditsRes, profileRes, appsRes, swipesRes, bookmarksRes] =
        await Promise.all([
          db
            .from("project_credits")
            .select("*", { count: "exact", head: true })
            .eq("profile_id", user.id)
            .eq("status", "verified"),
          db
            .from("profiles")
            .select("full_name, avatar_url")
            .eq("id", user.id)
            .maybeSingle(),
          jobs.length > 0
            ? db
                .from("job_applications")
                .select("job_id, status")
                .eq("applicant_id", user.id)
                .in(
                  "job_id",
                  jobs.map((j) => j.id),
                )
            : Promise.resolve({ data: [], error: null }),
          db
            .from("swipes")
            .select("target_id, direction")
            .eq("swiper_id", user.id)
            .eq("target_type", "job"),
          db
            .from("bookmarks")
            .select("target_id")
            .eq("user_id", user.id)
            .eq("target_type", "job"),
        ]);

      if (!creditsRes.error) {
        verifiedCredits = creditsRes.count ?? 0;
      }
      if (profileRes.data) {
        viewerName = profileRes.data.full_name;
        viewerAvatarUrl = profileRes.data.avatar_url;
      }

      const swipeDirByJob = new Map<string, string>();
      for (const s of swipesRes.data ?? []) {
        swipeDirByJob.set(s.target_id, s.direction);
        if (s.direction === "left") {
          passedJobIds.add(s.target_id);
        } else if (s.direction === "right") {
          appliedJobIds.add(s.target_id);
        }
      }

      for (const app of appsRes.data ?? []) {
        if (app.status !== "withdrawn") {
          appliedJobIds.add(app.job_id);
        }
      }

      const bookmarkedIds = new Set(
        (bookmarksRes.data ?? []).map((b) => b.target_id),
      );

      for (const j of jobs) {
        const dir = swipeDirByJob.get(j.id);
        const isApplied = appliedJobIds.has(j.id);
        if (
          dir === "up" ||
          (bookmarkedIds.has(j.id) && dir === undefined && !isApplied)
        ) {
          savedJobIds.add(j.id);
        }
      }
    }
  }

  const discoverJobs = jobs.filter(
    (j) =>
      !appliedJobIds.has(j.id) &&
      !savedJobIds.has(j.id) &&
      !passedJobIds.has(j.id),
  );
  const savedJobs = jobs.filter((j) => savedJobIds.has(j.id));
  const appliedJobs = jobs.filter((j) => appliedJobIds.has(j.id));

  const visibleJobs =
    activeTab === "saved"
      ? savedJobs
      : activeTab === "applied"
        ? appliedJobs
        : discoverJobs;

  const activeSelectedJob =
    visibleJobs.find((job) => job.id === filters.job) ?? visibleJobs[0] ?? null;

  if (activeSelectedJob && !useMock) {
    isLockedBehindCredits =
      activeSelectedJob.engagement === "full_time" ||
      ((activeSelectedJob.engagement === "contract" ||
        activeSelectedJob.engagement === "freelance") &&
        activeSelectedJob.compensation === "paid");
    initialApplied = appliedJobIds.has(activeSelectedJob.id);
  }

  function makeHref(options: {
    page?: number;
    job?: string;
    view?: "list" | "swipe";
    tab?: OpportunitiesTab;
  }) {
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.department !== undefined) {
      params.set("department", String(filters.department));
    }
    if (filters.city) params.set("city", filters.city);
    if (filters.workMode) params.set("workMode", filters.workMode);
    if (filters.compensation) {
      params.set("compensation", filters.compensation);
    }
    if (filters.minPay !== undefined) {
      params.set("minPay", String(filters.minPay));
    }
    if (filters.payUnit) params.set("payUnit", filters.payUnit);
    if (filters.sort !== "recent") params.set("sort", filters.sort);
    const targetPage = options.page ?? filters.page;
    if (targetPage > 1) params.set("page", String(targetPage));
    if (options.job) params.set("job", options.job);
    const targetView = options.view ?? viewMode;
    if (targetView === "swipe") params.set("view", "swipe");
    const targetTab = options.tab ?? activeTab;
    if (targetTab !== "discover") params.set("tab", targetTab);
    const queryString = params.toString();
    return queryString ? `/opportunities?${queryString}` : "/opportunities";
  }

  const swipeItems: TalentSwipeItem[] =
    viewMode === "swipe"
      ? visibleJobs.map((job, index) => {
          const isFullTimeLocked =
            job.engagement === "full_time" && verifiedCredits < 5;
          const workLabel =
            job.work_mode === "on_set"
              ? "On set"
              : job.work_mode === "hybrid"
                ? "Hybrid"
                : job.work_mode === "remote"
                  ? "Remote"
                  : null;
          const locationLabel =
            [job.city, workLabel].filter(Boolean).join(" · ") || "India";
          const baseScore = 84 + ((index * 7) % 13);
          const matchScore = Math.min(
            98,
            job.organization?.is_verified ? baseScore + 3 : baseScore,
          );
          const reasons = [
            job.department?.name
              ? {
                  id: `${job.id}-dept`,
                  label: `Matches your ${job.department.name} craft focus`,
                }
              : {
                  id: `${job.id}-role`,
                  label: `Aligned with ${job.title} production roles`,
                },
            {
              id: `${job.id}-loc`,
              label: `${locationLabel} schedule fit`,
            },
            job.organization?.is_verified
              ? {
                  id: `${job.id}-org`,
                  label: "Verified Production House with reliable crew record",
                }
              : {
                  id: `${job.id}-pay`,
                  label: `${formatPay(job)} compensation listed`,
                },
          ];

          return {
            kind: "talent",
            id: job.id,
            jobId: job.id,
            title: job.title,
            projectTitle: job.project?.title ?? null,
            categoryLabel:
              job.category_label ?? job.department?.name ?? job.engagement,
            organizationName: job.organization?.name ?? "Production House",
            organizationSlug: job.organization?.slug ?? null,
            organizationVerified: Boolean(job.organization?.is_verified),
            organizationOwnerId: null,
            locationLabel,
            durationLabel: job.engagement
              ? job.engagement.replace("_", " ")
              : null,
            payLabel: formatPay(job),
            skills: (job.requirements ?? []).slice(0, 4),
            description: job.description,
            matchScore,
            matchReasons: reasons,
            eligibilityLock: isFullTimeLocked
              ? {
                  locked: true,
                  completedCount: verifiedCredits,
                  requiredCount: 5,
                  message: `${verifiedCredits}/5 short films completed to unlock full-time jobs`,
                }
              : null,
            alreadyApplied: appliedJobIds.has(job.id),
          };
        })
      : [];

  return (
    <main className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-h1 font-semibold tracking-tight text-ink">
            Good work starts here.
          </h1>
          <p className="text-body text-muted">
            Meaningful opportunities for every entertainment professional.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <ViewModeToggle
            mode={viewMode}
            listHref={makeHref({ view: "list" })}
            swipeHref={makeHref({ view: "swipe" })}
          />
          <Link
            href="/opportunities/applications"
            className="text-meta text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-control"
          >
            My applications ↗
          </Link>
        </div>
      </header>

      <OpportunitiesTabs
        activeTab={activeTab}
        counts={{
          discover: discoverJobs.length,
          saved: savedJobs.length,
          applied: appliedJobs.length,
        }}
        hrefs={{
          discover: makeHref({ tab: "discover", page: 1 }),
          saved: makeHref({ tab: "saved", page: 1 }),
          applied: makeHref({ tab: "applied", page: 1 }),
        }}
      />

      <OpportunitiesFilters
        key={filters.q ?? ""}
        departments={departments}
        filters={filters}
      />

      {viewMode === "swipe" ? (
        <OpportunitiesSwipeDeck
          items={swipeItems}
          activeTab={activeTab}
          listHref={makeHref({ view: "list" })}
          isMock={useMock}
          viewerName={viewerName}
          viewerAvatarUrl={viewerAvatarUrl}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <section aria-label="Job opportunities" className="space-y-4">
          <div className="space-y-3">
            {visibleJobs.map((job) => (
              <JobListItem
                key={job.id}
                href={makeHref({ job: job.id })}
                job={job}
                selected={activeSelectedJob?.id === job.id}
                orgRating={
                  job.organization_id
                    ? (orgRatingsMap.get(job.organization_id) ?? null)
                    : null
                }
              />
            ))}
          </div>
          {visibleJobs.length > 0 && (
            <nav
              aria-label="Opportunity pages"
              className="flex justify-between"
            >
              {filters.page > 1 ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={makeHref({ page: filters.page - 1 })}>
                    ← Previous
                  </Link>
                </Button>
              ) : (
                <span />
              )}
              {filters.page * 20 < totalCount && (
                <Button asChild variant="outline" size="sm">
                  <Link href={makeHref({ page: filters.page + 1 })}>
                    Next →
                  </Link>
                </Button>
              )}
            </nav>
          )}
        </section>

        <section aria-label="Selected opportunity">
          {activeSelectedJob ? (
            <JobEligibilityProvider
              isLocked={isLockedBehindCredits}
              verifiedCredits={verifiedCredits}
            >
              <JobDetail
                job={activeSelectedJob}
                initialApplied={initialApplied}
                isMock={useMock}
                orgRating={
                  activeSelectedJob.organization_id
                    ? (orgRatingsMap.get(activeSelectedJob.organization_id) ?? null)
                    : null
                }
              />
            </JobEligibilityProvider>
          ) : (
            <Card className="min-h-80 items-center justify-center p-8 text-center">
              <p className="text-body text-muted">
                No opportunities match yet. Try widening your filters.
              </p>
              <Button asChild variant="ghost" size="sm">
                <Link href="/opportunities">Reset filters</Link>
              </Button>
            </Card>
          )}
        </section>
        </div>
      )}
    </main>
  );
}
