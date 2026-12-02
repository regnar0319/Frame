import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.string().uuid();
const applicationStatuses = [
  "submitted",
  "reviewing",
  "shortlisted",
  "interviewing",
  "offered",
  "rejected",
] as const;
const querySchema = z.object({
  status: z.enum(applicationStatuses).optional(),
  page: z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(z.number().int().max(5000))
    .optional(),
});

type RouteContext = {
  params: Promise<{ id: string }>;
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

    const search = new URL(request.url).searchParams;
    const parsedQuery = querySchema.safeParse({
      status: search.get("status") ?? undefined,
      page: search.get("page") ?? undefined,
    });
    if (!parsedQuery.success) {
      return NextResponse.json(
        {
          data: null,
          error: parsedQuery.error.issues[0]?.message ?? "Invalid query",
        },
        { status: 400 },
      );
    }

    const { data: job, error: jobError } = await supabase
      .from("jobs")
      .select("id, organization_id")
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
    if (!canManage) {
      return NextResponse.json(
        { data: null, error: "Forbidden" },
        { status: 403 },
      );
    }

    const page = parsedQuery.data.page ?? 1;
    let applicantsQuery = supabase
      .from("job_applications")
      .select(
        "*, profiles!job_applications_applicant_id_fkey(id, username, full_name, avatar_url, headline, city, years_experience, availability, available_from, is_verified)",
        { count: "exact" },
      )
      .eq("job_id", job.id)
      .or("status.neq.withdrawn,status.is.null");
    if (parsedQuery.data.status) {
      applicantsQuery = applicantsQuery.eq("status", parsedQuery.data.status);
    }

    const { data, error, count } = await applicantsQuery
      .order("created_at", { ascending: true, nullsFirst: false })
      .range((page - 1) * 20, page * 20 - 1);
    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({
      data: data ?? [],
      error: null,
      totalCount: count ?? 0,
    });
  } catch {
    return NextResponse.json(
      { data: null, error: "Something went wrong" },
      { status: 500 },
    );
  }
}
