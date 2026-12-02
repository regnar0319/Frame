import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import LogPayoutDialog, {
  type ProjectOption,
} from "./log-payout-dialog";
import { PayoutActions } from "./payout-actions";

export const metadata: Metadata = { title: "Earnings & payouts" };

const pageSchema = z.object({
  tab: z.enum(["daily", "post"]).optional().catch(undefined),
  role: z.enum(["all", "crew", "payer"]).optional().catch(undefined),
  page: z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(z.number().int().max(5000))
    .optional()
    .catch(undefined),
});

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function pageHref(
  searchParams: Record<string, string | string[] | undefined>,
  updates: Record<string, string | null>,
) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(searchParams)) {
    if (typeof value === "string") {
      params.set(key, value);
    } else if (Array.isArray(value)) {
      for (const item of value) {
        params.append(key, item);
      }
    }
  }

  for (const [key, value] of Object.entries(updates)) {
    params.delete(key);
    if (value !== null) {
      params.set(key, value);
    }
  }

  const query = params.toString();
  return query ? `/wallet?${query}` : "/wallet";
}

function formatDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function formatWorkDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

async function loadProjectOptions(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
): Promise<{ projects: ProjectOption[]; error: string | null }> {
  const [crewProjectsResult, ownerProjectsResult, membershipsResult] =
    await Promise.all([
      supabase
        .from("project_positions")
        .select("project:projects!project_positions_project_id_fkey(id,title)")
        .eq("profile_id", userId)
        .eq("status", "confirmed"),
      supabase.from("projects").select("id,title").eq("owner_id", userId),
      supabase
        .from("organization_members")
        .select("organization_id")
        .eq("profile_id", userId)
        .in("role", ["owner", "admin", "recruiter"]),
    ]);

  if (
    crewProjectsResult.error ||
    ownerProjectsResult.error ||
    membershipsResult.error
  ) {
    return {
      projects: [],
      error: "We couldn't load project options right now. Please try again.",
    };
  }

  const organizationIds = [
    ...new Set(membershipsResult.data.map((membership) => membership.organization_id)),
  ];
  let organizationProjects: { id: string; title: string }[] = [];

  if (organizationIds.length > 0) {
    const { data, error } = await supabase
      .from("projects")
      .select("id,title")
      .in("organization_id", organizationIds);
    if (error) {
      return {
        projects: [],
        error: "We couldn't load project options right now. Please try again.",
      };
    }
    organizationProjects = data ?? [];
  }

  const payerProjects = new Map<string, { id: string; title: string }>();
  for (const project of ownerProjectsResult.data) {
    payerProjects.set(project.id, project);
  }
  for (const project of organizationProjects) {
    payerProjects.set(project.id, project);
  }

  const options = new Map<string, ProjectOption>();
  for (const position of crewProjectsResult.data) {
    if (position.project) {
      options.set(position.project.id, {
        ...position.project,
        role: "crew",
        crew: [],
      });
    }
  }
  for (const project of payerProjects.values()) {
    options.set(project.id, {
      ...project,
      role: "payer",
      crew: [],
    });
  }

  const sortedOptions = [...options.values()]
    .sort((left, right) => left.title.localeCompare(right.title, "en"))
    .slice(0, 50);
  const payerProjectIds = sortedOptions
    .filter((project) => project.role === "payer")
    .map((project) => project.id);

  if (payerProjectIds.length === 0) {
    return { projects: sortedOptions, error: null };
  }

  const { data: positions, error: positionsError } = await supabase
    .from("project_positions")
    .select(
      "project_id,profile_id,profile:profiles!project_positions_profile_id_fkey(id,full_name)",
    )
    .in("project_id", payerProjectIds)
    .eq("status", "confirmed")
    .neq("profile_id", userId);

  if (positionsError) {
    return {
      projects: [],
      error: "We couldn't load project options right now. Please try again.",
    };
  }

  const crewByProject = new Map<string, ProjectOption["crew"]>();
  for (const position of positions ?? []) {
    if (!position.profile_id || !position.profile) {
      continue;
    }
    const crew = crewByProject.get(position.project_id) ?? [];
    if (!crew.some((member) => member.id === position.profile_id)) {
      crew.push({
        id: position.profile.id,
        name: position.profile.full_name,
      });
      crewByProject.set(position.project_id, crew);
    }
  }

  return {
    projects: sortedOptions.map((project) =>
      project.role === "payer"
        ? { ...project, crew: crewByProject.get(project.id) ?? [] }
        : project,
    ),
    error: null,
  };
}

export default async function WalletPage({ searchParams }: PageProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const rawSearchParams = await searchParams;
  const filters = pageSchema.parse(rawSearchParams);
  const tab = filters.tab ?? "daily";
  const role = filters.role ?? "all";
  const page = filters.page ?? 1;

  const projectOptionsQuery = loadProjectOptions(supabase, user.id);
  const summaryQuery = supabase.rpc("payout_summary", { p_project: undefined });
  let payoutsQuery = supabase
    .from("project_payouts")
    .select(
      "id,payout_type,status,project_id,crew_member_id,recruiter_id,day_rate,days_worked,work_dates,milestone_title,amount_inr,total_inr,created_at,approved_at,paid_at,released_at,project:projects!project_payouts_project_id_fkey(title),crew_member:profiles!project_payouts_crew_member_id_fkey(id,full_name,avatar_url),recruiter:profiles!project_payouts_recruiter_id_fkey(id,full_name)",
      { count: "exact" },
    )
    .eq("payout_type", tab === "daily" ? "daily_wage" : "post_project");

  if (role === "crew") {
    payoutsQuery = payoutsQuery.eq("crew_member_id", user.id);
  } else if (role === "payer") {
    payoutsQuery = payoutsQuery.eq("recruiter_id", user.id);
  }

  const [summaryResult, payoutsResult, projectOptions] = await Promise.all([
    summaryQuery,
    payoutsQuery
      .order("created_at", { ascending: false })
      .range((page - 1) * 20, page * 20 - 1),
    projectOptionsQuery,
  ]);
  const loadError = Boolean(summaryResult.error || payoutsResult.error);
  const summary = summaryResult.data?.[0];
  const entries = payoutsResult.data ?? [];
  const totalCount = payoutsResult.count ?? 0;
  const currencyFormatter = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });
  const numberFormatter = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
  });

  const summaryCards = [
    {
      label: "Total Settled (₹)",
      value: currencyFormatter.format(Number(summary?.total_paid ?? 0)),
      hint: "Paid and released",
    },
    {
      label: "Pending Post-Project Escrow (₹)",
      value: currencyFormatter.format(Number(summary?.pending_release ?? 0)),
      hint: "Tracked in Crewline, no funds held",
    },
    {
      label: "Unpaid Daily Wages (₹)",
      value: currencyFormatter.format(Number(summary?.unpaid_daily_wages ?? 0)),
      hint: `${currencyFormatter.format(Number(summary?.approved_wages ?? 0))} approved, awaiting payment`,
    },
  ];

  const linkFocus =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

  return (
    <main className="min-h-screen space-y-8 bg-canvas px-4 py-8 text-ink sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="space-y-2">
          <h1 className="text-h1 font-semibold tracking-tight text-ink">
            Earnings &amp; payouts
          </h1>
          <p className="text-body text-muted">
            Track wages and project payments in rupees. Crewline records what is
            agreed and approved; payments themselves are made between you and
            your crew.
          </p>
        </header>

        {loadError ? (
          <Card className="items-center gap-2 p-8 text-center">
            <p className="text-body text-muted" role="alert">
              We couldn&apos;t load this right now. Please try again.
            </p>
          </Card>
        ) : (
          <>
            <section
              aria-label="Payout summary"
              className="grid grid-cols-1 gap-4 sm:grid-cols-3"
            >
              {summaryCards.map((item) => (
                <Card
                  className="gap-2 border border-line bg-card p-4"
                  key={item.label}
                >
                  <p className="text-meta text-muted">{item.label}</p>
                  <p className="text-h1 font-semibold tabular-nums text-ink">
                    {item.value}
                  </p>
                  <p className="text-meta text-muted">{item.hint}</p>
                </Card>
              ))}
            </section>

            <nav
              aria-label="Payout views"
              className="flex flex-wrap items-end justify-between gap-4 border-b border-line"
            >
              <div className="flex flex-wrap gap-6">
                <Link
                  aria-current={tab === "daily" ? "page" : undefined}
                  className={`relative pb-3 text-body ${
                    tab === "daily"
                      ? "font-semibold text-ink"
                      : "text-muted hover:text-ink"
                  } ${linkFocus}`}
                  href={pageHref(rawSearchParams, {
                    tab: "daily",
                    page: null,
                  })}
                >
                  Daily wages
                  {tab === "daily" && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-px h-0.5 bg-accent"
                    />
                  )}
                </Link>
                <Link
                  aria-current={tab === "post" ? "page" : undefined}
                  className={`relative pb-3 text-body ${
                    tab === "post"
                      ? "font-semibold text-ink"
                      : "text-muted hover:text-ink"
                  } ${linkFocus}`}
                  href={pageHref(rawSearchParams, {
                    tab: "post",
                    page: null,
                  })}
                >
                  Post-project payments
                  {tab === "post" && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-px h-0.5 bg-accent"
                    />
                  )}
                </Link>
              </div>

              <div
                className="flex flex-wrap items-end gap-4 pb-3"
              >
                <div
                  aria-label="Filter payouts by role"
                  className="flex flex-wrap gap-4"
                >
                  {[
                    { value: "all", label: "All" },
                    { value: "crew", label: "As crew" },
                    { value: "payer", label: "As payer" },
                  ].map((item) => (
                    <Link
                      aria-current={role === item.value ? "page" : undefined}
                      className={`rounded-pill text-meta ${
                        role === item.value
                          ? "font-semibold text-ink"
                          : "text-muted hover:text-ink"
                      } ${linkFocus}`}
                      href={pageHref(rawSearchParams, {
                        role: item.value,
                        page: null,
                      })}
                      key={item.value}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
                <LogPayoutDialog
                  loadError={projectOptions.error}
                  mode={tab === "daily" ? "daily_wage" : "post_project"}
                  projects={projectOptions.projects}
                />
              </div>
            </nav>

            {entries.length === 0 ? (
              <Card className="items-center gap-2 p-8 text-center">
                <h2 className="text-title font-semibold text-ink">
                  {tab === "daily"
                    ? "No wage logs yet."
                    : "No project payments yet."}
                </h2>
                <p className="text-body text-muted">
                  {tab === "daily"
                    ? "Logged shoot days will appear here."
                    : "Milestones and final settlements will appear here."}
                </p>
              </Card>
            ) : tab === "daily" ? (
              <section aria-label="Daily wages" className="space-y-3">
                {entries.map((entry) => {
                  const isCrew = entry.crew_member_id === user.id;
                  const progressIndex =
                    entry.status === "paid"
                      ? 2
                      : entry.status === "approved"
                        ? 1
                        : 0;
                  const workDates = entry.work_dates ?? [];

                  return (
                    <Card
                      className="gap-3 border border-line bg-card p-4"
                      key={entry.id}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <Link
                            className={`rounded-card text-title font-semibold text-ink ${linkFocus}`}
                            href={`/projects/${entry.project_id}`}
                          >
                            {entry.project?.title ?? "Project details unavailable"}
                          </Link>
                          <p className="text-meta text-muted">
                            {isCrew
                              ? `Paid by ${entry.recruiter?.full_name ?? "Unknown"}`
                              : entry.crew_member?.full_name ?? "Unknown"}
                          </p>
                        </div>
                        <Badge className="bg-pill text-ink rounded-pill text-meta">
                          {entry.status === "logged"
                            ? "Logged"
                            : entry.status === "approved"
                              ? "Approved"
                              : "Paid"}
                        </Badge>
                      </div>

                      <p className="text-body text-ink">
                        ₹{numberFormatter.format(Number(entry.day_rate ?? 0))}
                        /day × {entry.days_worked ?? 0} days = ₹
                        {numberFormatter.format(Number(entry.total_inr ?? 0))}
                      </p>

                      {workDates.length > 0 && (
                        <ul
                          aria-label="Shoot dates"
                          className="flex flex-wrap gap-x-3 gap-y-1 text-meta text-muted"
                        >
                          {workDates.slice(0, 6).map((workDate, index) => (
                            <li key={`${workDate}-${index}`}>
                              {formatWorkDate(workDate)}
                            </li>
                          ))}
                          {workDates.length > 6 && (
                            <li>+{workDates.length - 6} more</li>
                          )}
                        </ul>
                      )}

                      <p className="flex flex-wrap gap-2 text-meta">
                        {["Logged", "Approved", "Paid"].map((step, index) => (
                          <span
                            className={
                              index <= progressIndex ? "text-ink" : "text-muted"
                            }
                            key={step}
                          >
                            {index > 0 && (
                              <span className="mr-2 text-muted">→</span>
                            )}
                            {step}
                          </span>
                        ))}
                      </p>
                      {!isCrew &&
                        (entry.status === "logged" ||
                          entry.status === "approved") && (
                          <div className="flex justify-end border-t border-line pt-3">
                            <PayoutActions
                              contextLabel={entry.project?.title ?? "Project"}
                              id={entry.id}
                              otherPartyName={
                                entry.crew_member?.full_name ?? "the crew member"
                              }
                              payoutType="daily_wage"
                              status={entry.status}
                              totalLabel={currencyFormatter.format(
                                Number(entry.total_inr ?? 0),
                              )}
                              viewerRole="payer"
                            />
                          </div>
                        )}
                    </Card>
                  );
                })}
              </section>
            ) : (
              <section
                aria-label="Post-project payments"
                className="grid grid-cols-1 gap-4 md:grid-cols-2"
              >
                {entries.map((entry) => {
                  const isCrew = entry.crew_member_id === user.id;
                  const createdDate = formatDate(entry.created_at);
                  const releasedDate = formatDate(entry.released_at);

                  return (
                    <Card
                      className="gap-3 border border-line bg-card p-4"
                      key={entry.id}
                    >
                      <h2 className="text-title font-semibold text-ink">
                        {entry.milestone_title ?? "Project milestone"}
                      </h2>
                      <Link
                        className={`rounded-card text-body font-semibold text-ink ${linkFocus}`}
                        href={`/projects/${entry.project_id}`}
                      >
                        {entry.project?.title ?? "Project details unavailable"}
                      </Link>
                      <p className="text-meta text-muted">
                        {isCrew
                          ? `Paid by ${entry.recruiter?.full_name ?? "Unknown"}`
                          : entry.crew_member?.full_name ?? "Unknown"}
                      </p>
                      <p className="text-title font-semibold text-ink">
                        ₹{numberFormatter.format(Number(entry.total_inr ?? 0))}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <Badge className="bg-pill text-ink rounded-pill text-meta">
                          {entry.status === "released" ? "Released" : "Pending"}
                        </Badge>
                        <p className="text-meta text-muted">
                          {createdDate && `Created ${createdDate}`}
                          {releasedDate && ` · Released ${releasedDate}`}
                        </p>
                      </div>
                      {!isCrew && entry.status === "pending" && (
                        <div className="flex justify-end border-t border-line pt-3">
                          <PayoutActions
                            contextLabel={
                              entry.milestone_title ??
                              entry.project?.title ??
                              "Project milestone"
                            }
                            id={entry.id}
                            otherPartyName={
                              entry.crew_member?.full_name ?? "the crew member"
                            }
                            payoutType="post_project"
                            status={entry.status}
                            totalLabel={currencyFormatter.format(
                              Number(entry.total_inr ?? 0),
                            )}
                            viewerRole="payer"
                          />
                        </div>
                      )}
                    </Card>
                  );
                })}
              </section>
            )}

            <nav
              aria-label="Payout pages"
              className="flex justify-between"
            >
              {page > 1 ? (
                <Link
                  className={`rounded-pill text-meta text-muted hover:text-ink ${linkFocus}`}
                  href={pageHref(rawSearchParams, {
                    page: String(page - 1),
                  })}
                >
                  ← Previous
                </Link>
              ) : (
                <span />
              )}
              {page * 20 < totalCount && (
                <Link
                  className={`rounded-pill text-meta text-muted hover:text-ink ${linkFocus}`}
                  href={pageHref(rawSearchParams, {
                    page: String(page + 1),
                  })}
                >
                  Next →
                </Link>
              )}
            </nav>
          </>
        )}

        <p className="text-meta text-muted">
          Crewline tracks logs, approvals and releases. It does not hold or
          transfer money.
        </p>
      </div>
    </main>
  );
}
