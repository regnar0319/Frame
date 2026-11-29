import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const orgIdSchema = z.string().uuid();
const jobIdSchema = z.string().uuid();

type RouteContext = {
  params: Promise<{ orgId: string }>;
};

export async function GET(request: Request, { params }: RouteContext) {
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

    const { orgId: rawOrgId } = await params;
    const parsedOrgId = orgIdSchema.safeParse(rawOrgId);
    if (!parsedOrgId.success) {
      return NextResponse.json(
        {
          data: null,
          error: parsedOrgId.error.issues[0]?.message ?? "Invalid organization ID",
        },
        { status: 400 },
      );
    }

    const parsedJobId = jobIdSchema.safeParse(
      new URL(request.url).searchParams.get("jobId"),
    );
    if (!parsedJobId.success) {
      return NextResponse.json(
        {
          data: null,
          error: parsedJobId.error.issues[0]?.message ?? "Invalid job ID",
        },
        { status: 400 },
      );
    }

    const orgId = parsedOrgId.data;
    const jobId = parsedJobId.data;
    const { data: membership, error: membershipError } = await supabase
      .from("organization_members")
      .select("organization_id")
      .eq("organization_id", orgId)
      .eq("profile_id", user.id)
      .maybeSingle();
    if (membershipError) {
      throw new Error(membershipError.message);
    }
    if (!membership) {
      return NextResponse.json(
        { data: null, error: "Forbidden" },
        { status: 403 },
      );
    }

    const { data: job, error: jobError } = await supabase
      .from("jobs")
      .select("id")
      .eq("id", jobId)
      .eq("organization_id", orgId)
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

    const { data, error } = await supabase.rpc("match_talent_for_job", {
      p_job: jobId,
    });
    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({ data: data ?? [], error: null });
  } catch {
    return NextResponse.json(
      { data: null, error: "Something went wrong" },
      { status: 500 },
    );
  }
}
