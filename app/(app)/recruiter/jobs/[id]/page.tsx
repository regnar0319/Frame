import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import JobStatusControl from "./job-status-control";
import { RecruiterSwipeDeck } from "./recruiter-swipe-deck";
import { Card } from "@/components/ui/card";
import { formatPay } from "@/components/features/JobDetail";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

type RouteProps = {
  params: Promise<{ id: string }>;
};

const idSchema = z.string().uuid();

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

export default async function RecruiterJobPage({ params }: RouteProps) {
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
          className="inline-flex rounded-control text-meta text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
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

  const workLocation = [
    job.city,
    workModeLabel(job.work_mode),
    formatPay(job),
  ]
    .filter((value): value is string => Boolean(value))
    .join(" · ");
  const department = job.departments?.name;
  const canUpdateJobStatus = job.posted_by === user.id;

  return (
    <main className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/recruiter"
          className="inline-flex rounded-control text-meta text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          ← Recruiter studio
        </Link>
      </div>

      <Card className="gap-5 p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-2">
            {department && (
              <p className="text-eyebrow font-medium uppercase tracking-widest text-muted">
                {department}
              </p>
            )}
            <h1 className="text-title font-semibold tracking-tight text-ink">
              {job.title}
            </h1>
            <p className="text-meta text-muted">{workLocation}</p>
            <span className="inline-flex rounded-pill bg-pill px-2.5 py-1 text-meta text-ink">
              {jobStatusLabel(job.status)}
            </span>
          </div>
          {canUpdateJobStatus && (
            <JobStatusControl jobId={job.id} currentStatus={job.status} />
          )}
        </div>
      </Card>

      <RecruiterSwipeDeck jobId={job.id} />
    </main>
  );
}
