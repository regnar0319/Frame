// PROTOTYPE ONLY: lets a demo user mark their own credit verified so the verified badge and job-unlock flow can be shown. Replace with the real verification flow (project owner / admin confirmation) before launch.
import { NextResponse } from "next/server";
import { getCurrentUser, type Db } from "@/lib/queries";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validators/common";

function failure(status: number, message: string) {
  return NextResponse.json({ data: null, error: { message } }, { status });
}

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(_request: Request, { params }: RouteContext) {
  if (process.env.ALLOW_DEMO_VERIFY !== "true") {
    return failure(403, "Demo verification is disabled");
  }

  let db: Db;
  let user: Awaited<ReturnType<typeof getCurrentUser>>;
  try {
    db = await createClient();
    user = await getCurrentUser(db);
  } catch {
    return failure(500, "Could not verify credit");
  }

  if (!user) {
    return failure(401, "Not signed in");
  }

  const { id } = await params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return failure(400, "Invalid credit id");
  }

  try {
    const { data: credit, error: creditError } = await db
      .from("project_credits")
      .select("id, profile_id, proof_url")
      .eq("id", parsedId.data)
      .eq("profile_id", user.id)
      .maybeSingle();

    if (creditError) {
      return failure(500, "Could not verify credit");
    }
    if (!credit) {
      return failure(404, "Credit not found");
    }
    if (!credit.proof_url?.trim()) {
      return failure(400, "Add a proof link first");
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("project_credits")
      .update({
        status: "verified",
        verified_at: new Date().toISOString(),
      })
      .eq("id", parsedId.data)
      .eq("profile_id", user.id)
      .select(
        "id, role_title, year, status, proof_url, verified_at, project:projects!project_credits_project_id_fkey(title, type, release_year)",
      )
      .maybeSingle();

    if (error || !data) {
      return failure(500, "Could not verify credit");
    }

    return NextResponse.json({
      data: {
        id: data.id,
        roleTitle: data.role_title,
        year: data.year,
        projectTitle: data.project?.title ?? null,
        projectType: data.project?.type ?? null,
        status: data.status,
        proofUrl: data.proof_url,
        verifiedAt: data.verified_at,
      },
      error: null,
    });
  } catch {
    return failure(500, "Could not verify credit");
  }
}
