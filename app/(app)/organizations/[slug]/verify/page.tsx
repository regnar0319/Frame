import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import VerifyForm from "./verify-form";

type PageProps = {
  params: Promise<{ slug: string }>;
};

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const registrationTypeLabels = {
  gst: "GST number",
  cin: "CIN",
  other: "Other registration ID",
};

export default async function OrganizationVerifyPage({ params }: PageProps) {
  const { slug } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: organization, error: organizationError } = await supabase
    .from("organizations")
    .select("id, name, slug, is_verified")
    .eq("slug", slug)
    .maybeSingle();

  if (organizationError) {
    throw new Error(organizationError.message);
  }
  if (!organization) {
    notFound();
  }

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("role")
    .eq("organization_id", organization.id)
    .eq("profile_id", user.id)
    .maybeSingle();

  if (membershipError) {
    throw new Error(membershipError.message);
  }

  const canRequest =
    membership?.role === "owner" || membership?.role === "admin";
  const { data: latestRequest, error: requestError } = await supabase
    .from("organization_verifications")
    .select(
      "company_name, registration_type, status, rejection_reason, created_at",
    )
    .eq("organization_id", organization.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (requestError) {
    throw new Error(requestError.message);
  }

  const verified =
    organization.is_verified === true || latestRequest?.status === "verified";

  return (
    <main className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-3">
        <Link
          className="text-body text-muted underline-offset-4 hover:underline"
          href={`/organizations/${organization.slug}`}
        >
          ← {organization.name}
        </Link>
        <div className="space-y-2">
          <h1 className="text-h1 font-semibold tracking-tight text-ink">
            Verify your production house
          </h1>
          <p className="text-body text-muted">
            Verified studios earn a Verified Production House badge on their
            opportunities. Verification is free and has nothing to do with
            credits.
          </p>
        </div>
      </header>

      {!canRequest ? (
        <Card className="p-6">
          <p className="text-body text-muted">
            Only studio owners and admins can request verification.
          </p>
        </Card>
      ) : verified ? (
        <Card className="p-6">
          <h2 className="text-title font-semibold text-ink">
            Your production house is verified
          </h2>
          <p className="text-body text-muted">
            {latestRequest?.company_name ?? organization.name}
            {latestRequest?.registration_type
              ? ` · ${registrationTypeLabels[latestRequest.registration_type]}`
              : ""}
          </p>
        </Card>
      ) : latestRequest?.status === "pending" ? (
        <Card className="p-6">
          <h2 className="text-title font-semibold text-ink">
            Your request is under review
          </h2>
          <p className="text-body text-muted">
            {latestRequest.company_name} ·{" "}
            {latestRequest.created_at
              ? dateFormatter.format(new Date(latestRequest.created_at))
              : "Date unavailable"}
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {latestRequest?.status === "rejected" &&
            latestRequest.rejection_reason && (
              <p className="rounded-control bg-pill p-4 text-body text-muted">
                Rejection reason: {latestRequest.rejection_reason}
              </p>
            )}
          <VerifyForm organizationId={organization.id} />
        </div>
      )}
    </main>
  );
}
