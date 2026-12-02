import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, type Db } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validators/common";

const proofUrlMessage = "Enter a valid http(s) link, up to 500 characters";

function failure(status: number, message: string) {
  return NextResponse.json({ data: null, error: { message } }, { status });
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.hostname.length > 0
    );
  } catch {
    return false;
  }
}

const patchSchema = z.object({
  proofUrl: z
    .union([
      z.null(),
      z
        .string()
        .trim()
        .max(500)
        .refine((value) => value === "" || isHttpUrl(value), proofUrlMessage),
    ])
    .transform((value) => (value === "" ? null : value)),
}).strict();

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, { params }: RouteContext) {
  let db: Db;
  let user: Awaited<ReturnType<typeof getCurrentUser>>;
  try {
    db = await createClient();
    user = await getCurrentUser(db);
  } catch {
    return failure(500, "Could not update credit");
  }

  if (!user) {
    return failure(401, "Not signed in");
  }

  const { id } = await params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return failure(400, "Invalid credit id");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return failure(400, "Invalid JSON body");
  }

  const parsedBody = patchSchema.safeParse(body);
  if (!parsedBody.success) {
    return failure(400, proofUrlMessage);
  }

  try {
    const { data, error } = await db
      .from("project_credits")
      .update({ proof_url: parsedBody.data.proofUrl })
      .eq("id", parsedId.data)
      .eq("profile_id", user.id)
      .select(
        "id, role_title, year, status, proof_url, verified_at, project:projects!project_credits_project_id_fkey(title, type, release_year)",
      )
      .maybeSingle();

    if (error) {
      return failure(500, "Could not update credit");
    }
    if (!data) {
      return failure(404, "Credit not found");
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
    return failure(500, "Could not update credit");
  }
}
