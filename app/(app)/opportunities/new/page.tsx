import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import NewOpportunityForm from "./new-opportunity-form";
import { listDepartments, type Row } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Post an opportunity" };

const querySchema = z.object({
  org: z.string().uuid().optional().catch(undefined),
});

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type DepartmentOption = Pick<Row<"departments">, "id" | "name">;

export default async function NewOpportunityPage({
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

  const { data: memberships, error: membershipsError } = await supabase
    .from("organization_members")
    .select("organization_id, role, created_at")
    .eq("profile_id", user.id)
    .order("created_at", { ascending: true, nullsFirst: false });

  if (membershipsError) {
    throw new Error(membershipsError.message);
  }

  const availableMemberships = memberships ?? [];
  if (availableMemberships.length === 0) {
    return (
      <main>
        <Card className="items-center gap-3 p-8 text-center">
          <h1 className="text-title font-semibold text-ink">
            Create your studio to post opportunities.
          </h1>
          <Button type="button">Create your studio</Button>
        </Card>
      </main>
    );
  }

  const selectedMembership =
    (query.org
      ? availableMemberships.find(
          (membership) => membership.organization_id === query.org,
        )
      : undefined) ?? availableMemberships[0];
  const canPost =
    selectedMembership.role === "owner" ||
    selectedMembership.role === "admin" ||
    selectedMembership.role === "recruiter";

  if (!canPost) {
    return (
      <main className="space-y-6">
        <Link
          href="/recruiter"
          className="inline-flex text-meta text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        >
          ← Recruiter studio
        </Link>
        <p className="text-body text-muted">
          Only studio admins and recruiters can post opportunities.
        </p>
      </main>
    );
  }

  const departments = await listDepartments(supabase);
  const departmentOptions: DepartmentOption[] = departments.map(
    ({ id, name }) => ({ id, name }),
  );

  return (
    <main className="space-y-6">
      <Link
        href="/recruiter"
        className="inline-flex text-meta text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
      >
        ← Recruiter studio
      </Link>

      <header className="space-y-1">
        <h1 className="text-h1 font-semibold tracking-tight text-ink">
          Post an opportunity
        </h1>
        <p className="text-body text-muted">
          Every craft deserves a clear brief. Pay is always shown with its unit.
        </p>
      </header>

      <Card className="mx-auto max-w-3xl p-6">
        <NewOpportunityForm
          organizationId={selectedMembership.organization_id}
          departments={departmentOptions}
        />
      </Card>
    </main>
  );
}
