import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import JobDetail from "@/components/features/JobDetail";
import { createClient } from "@/lib/supabase/server";

type PageProps = {
  params: Promise<{ id: string }>;
};

const jobIdSchema = z.string().uuid();
const jobSelect =
  "*, organization:organizations!jobs_organization_id_fkey(name,is_verified), department:departments!jobs_department_id_fkey(name), project:projects!jobs_project_id_fkey(title,type)";

async function loadJob(id: string) {
  const supabase = await createClient();
  const { data: job, error } = await supabase
    .from("jobs")
    .select(jobSelect)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return { supabase, job };
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const validation = jobIdSchema.safeParse(id);
  if (!validation.success) {
    return { title: "Opportunity" };
  }

  const { job } = await loadJob(validation.data);
  return { title: job?.title ?? "Opportunity" };
}

export default async function OpportunityPage({ params }: PageProps) {
  const { id } = await params;
  const validation = jobIdSchema.safeParse(id);
  if (!validation.success) {
    notFound();
  }

  const { supabase, job } = await loadJob(validation.data);
  if (!job) {
    notFound();
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  let initialApplied = false;

  if (user) {
    const { data: application, error } = await supabase
      .from("job_applications")
      .select("id, status")
      .eq("job_id", job.id)
      .eq("applicant_id", user.id)
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    initialApplied = Boolean(
      application && application.status !== "withdrawn",
    );
  }

  return (
    <main className="mx-auto max-w-3xl space-y-4">
      <Link
        className="inline-flex text-meta text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        href="/opportunities"
      >
        ← Opportunities
      </Link>
      <JobDetail job={job} initialApplied={initialApplied} />
    </main>
  );
}
