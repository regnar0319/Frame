import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const orgIdSchema = z.string().uuid();

type RouteContext = {
  params: Promise<{ orgId: string }>;
};

export async function GET(_request: Request, { params }: RouteContext) {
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

    const orgId = parsedOrgId.data;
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

    const { data, error } = await supabase.rpc("recruiter_stats", {
      p_org: orgId,
    });
    if (error) {
      throw new Error(error.message);
    }
    const row = data?.[0];
    if (!row) {
      throw new Error("Recruiter statistics were not returned.");
    }

    return NextResponse.json({ data: row, error: null });
  } catch {
    return NextResponse.json(
      { data: null, error: "Something went wrong" },
      { status: 500 },
    );
  }
}
