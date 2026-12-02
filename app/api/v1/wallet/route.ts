import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const payoutTypes = ["daily_wage", "post_project"] as const;
const payoutStatuses = ["logged", "approved", "paid", "pending", "released"] as const;

const querySchema = z.object({
  projectId: z.string().uuid().optional(),
  type: z.enum(payoutTypes).optional(),
  status: z.enum(payoutStatuses).optional(),
  role: z.enum(["all", "crew", "payer"]).optional(),
  page: z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(z.number().int().max(Math.floor(Number.MAX_SAFE_INTEGER / 20)))
    .optional(),
});

export async function GET(request: Request) {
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

    const params = new URL(request.url).searchParams;
    const validation = querySchema.safeParse({
      projectId: params.get("projectId") ?? undefined,
      type: params.get("type") ?? undefined,
      status: params.get("status") ?? undefined,
      role: params.get("role") ?? undefined,
      page: params.get("page") ?? undefined,
    });
    if (!validation.success) {
      return NextResponse.json(
        {
          data: null,
          error: validation.error.issues[0]?.message ?? "Invalid query",
        },
        { status: 400 },
      );
    }

    const filters = validation.data;
    const page = filters.page ?? 1;
    const role = filters.role ?? "all";

    const summaryQuery = supabase.rpc("payout_summary", {
      p_project: filters.projectId ?? undefined,
    });
    let entriesQuery = supabase
      .from("project_payouts")
      .select(
        "id,payout_type,status,project_id,crew_member_id,recruiter_id,day_rate,days_worked,work_dates,milestone_title,amount_inr,total_inr,created_at,approved_at,paid_at,released_at,project:projects!project_payouts_project_id_fkey(title),crew_member:profiles!project_payouts_crew_member_id_fkey(id,full_name,avatar_url),recruiter:profiles!project_payouts_recruiter_id_fkey(id,full_name)",
        { count: "exact" },
      );

    if (filters.projectId) {
      entriesQuery = entriesQuery.eq("project_id", filters.projectId);
    }
    if (filters.type) {
      entriesQuery = entriesQuery.eq("payout_type", filters.type);
    }
    if (filters.status) {
      entriesQuery = entriesQuery.eq("status", filters.status);
    }
    if (role === "crew") {
      entriesQuery = entriesQuery.eq("crew_member_id", user.id);
    } else if (role === "payer") {
      entriesQuery = entriesQuery.eq("recruiter_id", user.id);
    }

    const [summaryResult, entriesResult] = await Promise.all([
      summaryQuery,
      entriesQuery
        .order("created_at", { ascending: false })
        .range((page - 1) * 20, page * 20 - 1),
    ]);

    if (summaryResult.error || entriesResult.error) {
      throw new Error("Could not load payout ledger");
    }

    const summary = summaryResult.data?.[0];
    const entries = (entriesResult.data ?? []).map((entry) => ({
      id: entry.id,
      payoutType: entry.payout_type,
      status: entry.status,
      projectId: entry.project_id,
      projectTitle: entry.project?.title ?? null,
      crewMember: {
        id: entry.crew_member_id,
        fullName: entry.crew_member?.full_name ?? "",
        avatarUrl: entry.crew_member?.avatar_url ?? null,
      },
      recruiter: {
        id: entry.recruiter_id,
        fullName: entry.recruiter?.full_name ?? "",
      },
      dayRate: entry.day_rate === null ? null : Number(entry.day_rate),
      daysWorked: entry.days_worked,
      workDates: entry.work_dates,
      milestoneTitle: entry.milestone_title,
      amountInr:
        entry.amount_inr === null ? null : Number(entry.amount_inr),
      totalInr: Number(entry.total_inr ?? 0),
      createdAt: entry.created_at,
      approvedAt: entry.approved_at,
      paidAt: entry.paid_at,
      releasedAt: entry.released_at,
      viewerRole: entry.crew_member_id === user.id ? "crew" : "payer",
    }));

    return NextResponse.json({
      data: {
        summary: {
          totalPaid: Number(summary?.total_paid ?? 0),
          pendingRelease: Number(summary?.pending_release ?? 0),
          approvedWages: Number(summary?.approved_wages ?? 0),
          unpaidDailyWages: Number(summary?.unpaid_daily_wages ?? 0),
        },
        entries,
      },
      error: null,
      totalCount: entriesResult.count ?? 0,
    });
  } catch {
    return NextResponse.json(
      { data: null, error: "Something went wrong" },
      { status: 500 },
    );
  }
}
