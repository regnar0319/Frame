import { NextResponse } from "next/server";
import { getCurrentUser, type Db } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

function failure(status: number, message: string) {
  return NextResponse.json({ data: null, error: { message } }, { status });
}

export async function GET() {
  let db: Db;
  let user: Awaited<ReturnType<typeof getCurrentUser>>;
  try {
    db = await createClient();
    user = await getCurrentUser(db);
  } catch {
    return failure(500, "Could not load credits");
  }

  if (!user) {
    return failure(401, "Not signed in");
  }

  try {
    const { data, error } = await db
      .from("project_credits")
      .select(
        "id, role_title, year, status, proof_url, verified_at, created_at, project:projects!project_credits_project_id_fkey(title, type, release_year)",
      )
      .eq("profile_id", user.id)
      .order("year", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false, nullsFirst: false });

    if (error) {
      return failure(500, "Could not load credits");
    }

    const credits = data.map((credit) => ({
      id: credit.id,
      roleTitle: credit.role_title,
      year: credit.year,
      projectTitle: credit.project?.title ?? null,
      projectType: credit.project?.type ?? null,
      status: credit.status,
      proofUrl: credit.proof_url,
      verifiedAt: credit.verified_at,
    }));

    return NextResponse.json({
      data: {
        credits,
        summary: {
          verifiedCount: credits.filter((credit) => credit.status === "verified")
            .length,
          totalCount: credits.length,
        },
      },
      error: null,
    });
  } catch {
    return failure(500, "Could not load credits");
  }
}
