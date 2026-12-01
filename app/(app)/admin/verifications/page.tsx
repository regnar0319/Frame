import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import ReviewActions from "./review-actions";

const statuses = ["pending", "verified", "rejected"] as const;
const querySchema = z.object({
  status: z.enum(statuses).catch("pending"),
  page: z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(z.number().int().max(5000))
    .catch(1),
});

const registrationTypeLabels = {
  gst: "GST number",
  cin: "CIN",
  other: "Other registration ID",
};
const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminVerificationsPage({
  searchParams,
}: PageProps) {
  const query = querySchema.parse(await searchParams);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: isAdmin, error: adminError } =
    await supabase.rpc("is_platform_admin");
  if (adminError) {
    throw new Error(adminError.message);
  }
  if (!isAdmin) {
    notFound();
  }

  const { data: requests, error: requestsError, count } = await supabase
    .from("organization_verifications")
    .select(
      "id, company_name, registration_type, registration_id, website_url, showreel_url, status, created_at, organization:organizations!organization_verifications_organization_id_fkey(name, slug)",
      { count: "exact" },
    )
    .eq("status", query.status)
    .order("created_at", { ascending: query.status === "pending" })
    .range((query.page - 1) * 20, query.page * 20 - 1);

  if (requestsError) {
    throw new Error(requestsError.message);
  }

  const tabs = [
    { status: "pending", label: "Pending" },
    { status: "verified", label: "Verified" },
    { status: "rejected", label: "Rejected" },
  ] as const;
  const hasPreviousPage = query.page > 1;
  const hasNextPage = (count ?? 0) > query.page * 20;

  return (
    <main className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-h1 font-semibold tracking-tight text-ink">
          Verification requests
        </h1>
        <p className="text-body text-muted">
          Demo admin: approve or reject production house requests.
        </p>
      </header>

      <nav aria-label="Verification request status" className="flex gap-2">
        {tabs.map((tab) => (
          <Button
            asChild
            key={tab.status}
            variant={query.status === tab.status ? "default" : "secondary"}
          >
            <Link href={`/admin/verifications?status=${tab.status}`}>
              {tab.label}
            </Link>
          </Button>
        ))}
      </nav>

      {requests && requests.length > 0 ? (
        <div className="space-y-4">
          {requests.map((request) => (
            <Card className="gap-4 p-6" key={request.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <Link
                    className="text-title font-semibold text-ink underline-offset-4 hover:underline"
                    href={`/organizations/${request.organization?.slug ?? ""}`}
                  >
                    {request.organization?.name ?? "Organization"}
                  </Link>
                  <p className="text-body text-muted">
                    {request.company_name}
                  </p>
                </div>
                <Badge>{request.status}</Badge>
              </div>

              <dl className="grid gap-3 text-body sm:grid-cols-2">
                <div>
                  <dt className="text-meta text-muted">Registration</dt>
                  <dd className="text-ink">
                    {registrationTypeLabels[request.registration_type]} ·{" "}
                    {request.registration_id}
                  </dd>
                </div>
                <div>
                  <dt className="text-meta text-muted">Submitted</dt>
                  <dd className="text-ink">
                    {dateFormatter.format(new Date(request.created_at))}
                  </dd>
                </div>
                <div>
                  <dt className="text-meta text-muted">Official website</dt>
                  <dd>
                    <a
                      className="break-all text-ink underline-offset-4 hover:underline"
                      href={request.website_url}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      {request.website_url}
                    </a>
                  </dd>
                </div>
                {request.showreel_url && (
                  <div>
                    <dt className="text-meta text-muted">Showreel</dt>
                    <dd>
                      <a
                        className="break-all text-ink underline-offset-4 hover:underline"
                        href={request.showreel_url}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        {request.showreel_url}
                      </a>
                    </dd>
                  </div>
                )}
              </dl>

              {request.status === "pending" && (
                <ReviewActions requestId={request.id} />
              )}
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-6">
          <p className="text-body text-muted">No requests here.</p>
        </Card>
      )}

      {(hasPreviousPage || hasNextPage) && (
        <nav
          aria-label="Verification request pages"
          className="flex items-center justify-between"
        >
          {hasPreviousPage ? (
            <Button asChild variant="secondary">
              <Link
                href={`/admin/verifications?status=${query.status}&page=${query.page - 1}`}
              >
                Previous
              </Link>
            </Button>
          ) : (
            <span />
          )}
          {hasNextPage && (
            <Button asChild variant="secondary">
              <Link
                href={`/admin/verifications?status=${query.status}&page=${query.page + 1}`}
              >
                Next
              </Link>
            </Button>
          )}
        </nav>
      )}
    </main>
  );
}
