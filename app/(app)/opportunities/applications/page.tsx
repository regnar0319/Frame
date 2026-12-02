import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { BadgeCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatPay } from "@/components/features/JobDetail";
import { createClient } from "@/lib/supabase/server";
import type { Row } from "@/lib/queries";

export const metadata: Metadata = { title: "My applications" };

const pageSchema = z.object({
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

type ApplicationStatus = NonNullable<Row<"job_applications">["status"]>;

const statusLabels: Record<ApplicationStatus, string> = {
  submitted: "Submitted",
  reviewing: "Reviewing",
  shortlisted: "Shortlisted",
  interviewing: "Interviewing",
  offered: "Offered",
  rejected: "Not selected",
  withdrawn: "Withdrawn",
};

function workModeLabel(workMode: Row<"jobs">["work_mode"]) {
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

function pageHref(page: number) {
  return page > 1 ? `/opportunities/applications?page=${page}` : "/opportunities/applications";
}

export default async function ApplicationsPage({ searchParams }: PageProps) {
  const parsed = pageSchema.parse(await searchParams);
  const page = parsed.page ?? 1;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: applications, error, count } = await supabase
    .from("job_applications")
    .select(
      "*, jobs(*, organizations(name, is_verified), departments(name))",
      { count: "exact" },
    )
    .eq("applicant_id", user.id)
    .neq("status", "withdrawn")
    .order("created_at", { ascending: false, nullsFirst: false })
    .range((page - 1) * 20, page * 20 - 1);

  if (error) {
    throw new Error(error.message);
  }

  const rows = applications ?? [];
  const totalCount = count ?? 0;

  return (
    <main className="space-y-6">
      <Link
        href="/opportunities"
        className="inline-flex text-meta text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
      >
        ← Opportunities
      </Link>

      <header className="space-y-1">
        <h1 className="text-h1 font-semibold tracking-tight text-ink">
          My applications
        </h1>
        <p className="text-body text-muted">
          Track every opportunity you&apos;ve applied to.
        </p>
      </header>

      {rows.length === 0 && totalCount === 0 ? (
        <Card className="items-center gap-3 p-8 text-center">
          <h2 className="text-title font-semibold text-ink">
            You haven&apos;t applied to anything yet.
          </h2>
          <p className="text-body text-muted">
            Networking and applying are always free.
          </p>
          <Button asChild>
            <Link href="/opportunities">Browse opportunities →</Link>
          </Button>
        </Card>
      ) : (
        <>
          <section aria-label="Active applications" className="space-y-3">
            {rows.map((application) => {
              const job = application.jobs;
              const status = application.status;
              const appliedDate = formatDate(application.created_at, true);
              const interviewDate =
                status === "interviewing"
                  ? formatDate(application.interview_at, false)
                  : null;
              const organizationName = job?.organizations?.name;
              const locationDetails = job
                ? [job.city, workModeLabel(job.work_mode)].filter(
                    (value): value is string => Boolean(value),
                  )
                : [];

              return (
                <Link
                  key={application.id}
                  href={`/opportunities?job=${encodeURIComponent(
                    application.job_id,
                  )}`}
                  className="block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                >
                  <Card className="flex-row items-start justify-between gap-4 p-4">
                    <div className="min-w-0 space-y-1">
                      <h2 className="text-title font-semibold text-ink">
                        {job?.title ?? "Opportunity details unavailable"}
                      </h2>
                      {job ? (
                        <p className="flex flex-wrap items-center gap-1 text-meta text-muted">
                          {organizationName && <span>{organizationName}</span>}
                          {job?.organizations?.is_verified && (
                            <BadgeCheck
                              aria-label="Verified organization"
                              role="img"
                              className="size-4 shrink-0 text-ink"
                            />
                          )}
                          {locationDetails.length > 0 && (
                            <span>
                              {organizationName && " · "}
                              {locationDetails.join(" · ")}
                            </span>
                          )}
                        </p>
                      ) : (
                        <p className="text-meta text-muted">
                          Opportunity details are unavailable.
                        </p>
                      )}
                      {job && (
                        <p className="text-meta text-ink">{formatPay(job)}</p>
                      )}
                      {job && job.status !== "open" && (
                        <p className="text-meta text-muted">Closed</p>
                      )}
                    </div>

                    <div className="shrink-0 space-y-1 text-right">
                      <Badge>
                        {status ? statusLabels[status] : "Status unavailable"}
                      </Badge>
                      {appliedDate && (
                        <p className="text-meta text-muted">
                          Applied {appliedDate}
                        </p>
                      )}
                      {interviewDate && (
                        <p className="text-meta text-muted">
                          Interview {interviewDate}
                        </p>
                      )}
                    </div>
                  </Card>
                </Link>
              );
            })}
          </section>

          <nav
            aria-label="Application pages"
            className="flex justify-between"
          >
            {page > 1 ? (
              <Button asChild variant="outline" size="sm">
                <Link href={pageHref(page - 1)}>← Previous</Link>
              </Button>
            ) : (
              <span />
            )}
            {page * 20 < totalCount && (
              <Button asChild variant="outline" size="sm">
                <Link href={pageHref(page + 1)}>Next →</Link>
              </Button>
            )}
          </nav>
        </>
      )}
    </main>
  );
}
