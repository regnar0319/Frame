import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.string().uuid();
const statusSchema = z
  .object({
    status: z.enum(["draft", "open", "closed", "filled"]),
  })
  .strict();

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { data: null, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { id: rawId } = await params;
    const parsedId = idSchema.safeParse(rawId);
    if (!parsedId.success) {
      return NextResponse.json(
        {
          data: null,
          error: parsedId.error.issues[0]?.message ?? "Invalid job ID",
        },
        { status: 400 },
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { data: null, error: "Invalid JSON body" },
        { status: 400 },
      );
    }
    const validation = statusSchema.safeParse(rawBody);
    if (!validation.success) {
      return NextResponse.json(
        {
          data: null,
          error: validation.error.issues[0]?.message ?? "Invalid request",
        },
        { status: 400 },
      );
    }

    const { data: job, error: jobError } = await supabase
      .from("jobs")
      .select("id, organization_id, posted_by")
      .eq("id", parsedId.data)
      .maybeSingle();
    if (jobError) {
      throw new Error(jobError.message);
    }
    if (!job) {
      return NextResponse.json(
        { data: null, error: "Not found" },
        { status: 404 },
      );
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
    if (!canManage || job.posted_by !== user.id) {
      return NextResponse.json(
        { data: null, error: "Forbidden" },
        { status: 403 },
      );
    }

    const { data: updatedJob, error: updateError } = await supabase
      .from("jobs")
      .update({ status: validation.data.status })
      .eq("id", job.id)
      .eq("posted_by", user.id)
      .select("id")
      .maybeSingle();
    if (updateError) {
      throw new Error(updateError.message);
    }
    if (!updatedJob) {
      return NextResponse.json(
        { data: null, error: "Not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ data: { ok: true }, error: null });
  } catch {
    return NextResponse.json(
      { data: null, error: "Something went wrong" },
      { status: 500 },
    );
  }
}
