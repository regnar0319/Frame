import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatPay } from "@/components/features/JobDetail";
import VerifiedProductionHouseBadge from "@/components/features/VerifiedProductionHouseBadge";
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

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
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

  return { title: organization?.name ?? "Organization" };
}

export default async function OrganizationPage({ params }: PageProps) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: organization, error: organizationError } = await supabase
    .from("organizations")
    .select("id, name, slug, is_verified, about, city, state, website")
    .eq("slug", slug)
    .maybeSingle();

  if (organizationError) {
    throw new Error(organizationError.message);
  }
  if (!organization) {
    notFound();
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) {
    throw new Error(userError.message);
  }

  let canRequestVerification = false;
  if (user && !organization.is_verified) {
    const { data: membership, error: membershipError } = await supabase
      .from("organization_members")
      .select("role")
      .eq("organization_id", organization.id)
      .eq("profile_id", user.id)
      .maybeSingle();

    if (membershipError) {
      throw new Error(membershipError.message);
    }

    canRequestVerification =
      membership?.role === "owner" || membership?.role === "admin";
  }

  const { data: jobs, error: jobsError } = await supabase
    .from("jobs")
    .select(
      "id, title, city, work_mode, compensation, pay_min, pay_max, pay_unit",
    )
    .eq("organization_id", organization.id)
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(10);

  if (jobsError) {
    throw new Error(jobsError.message);
  }

  const location = [organization.city, organization.state]
    .filter((value): value is string => Boolean(value))
    .join(", ");

  return (
    <main className="space-y-8">
      <Card className="gap-4 rounded-card border border-line bg-card p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-h1 font-semibold tracking-tight text-ink">
            {organization.name}
          </h1>
          {organization.is_verified && <VerifiedProductionHouseBadge />}
        </div>
        {organization.about && (
          <p className="text-body text-muted">{organization.about}</p>
        )}
        {location && <p className="text-body text-muted">{location}</p>}
        {organization.website && (
          <a
            className="w-fit break-all text-body text-ink underline-offset-4 hover:underline"
            href={organization.website}
            rel="noopener noreferrer"
            target="_blank"
          >
            {organization.website}
          </a>
        )}
      </Card>

      {canRequestVerification && (
        <div className="space-y-3 rounded-card border border-line bg-pill p-6">
          <h2 className="text-title font-semibold text-ink">Get verified</h2>
          <p className="text-body text-muted">
            Verified studios earn a Verified Production House badge on their
            opportunities.
          </p>
          <Button asChild variant="secondary">
            <Link href={`/organizations/${organization.slug}/verify`}>
              Request verification →
            </Link>
          </Button>
        </div>
      )}

      <section className="space-y-4">
        <h2 className="text-title font-semibold text-ink">
          Open opportunities
        </h2>
        {jobs && jobs.length > 0 ? (
          <div className="space-y-3">
            {jobs.map((job: OrganizationJob) => {
              const details = [job.city, workModeLabel(job.work_mode)]
                .filter((value): value is string => Boolean(value))
                .join(" · ");

              return (
                <Link
                  className="block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                  href={`/opportunities?job=${job.id}`}
                  key={job.id}
                >
                  <Card className="gap-2 p-4 transition-colors hover:border-ink">
                    <h3 className="text-title font-semibold text-ink">
                      {job.title}
                    </h3>
                    <p className="text-meta text-muted">
                      {details || "Location not listed"}
                    </p>
                    <p className="text-meta text-ink">{formatPay(job)}</p>
                  </Card>
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="text-body text-muted">
            No open opportunities right now.
          </p>
        )}
      </section>
    </main>
  );
}
