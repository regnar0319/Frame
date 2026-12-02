import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const dailyWageSchema = z
  .object({
    payoutType: z.literal("daily_wage"),
    projectId: z.string().uuid(),
    dayRate: z.number().finite().positive().max(1_000_000),
    workDates: z
      .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
      .min(1)
      .max(31),
    crewMemberId: z.string().uuid().optional(),
  })
  .strict();

const postProjectSchema = z
  .object({
    payoutType: z.literal("post_project"),
    projectId: z.string().uuid(),
    crewMemberId: z.string().uuid(),
    milestoneTitle: z.string().trim().min(2).max(120),
    amountInr: z.number().finite().positive().max(100_000_000),
  })
  .strict();

const createPayoutSchema = z
  .discriminatedUnion("payoutType", [dailyWageSchema, postProjectSchema])
  .superRefine((body, context) => {
    if (body.payoutType !== "daily_wage") {
      return;
    }

    if (new Set(body.workDates).size !== body.workDates.length) {
      context.addIssue({
        code: "custom",
        path: ["workDates"],
        message: "Work dates must be unique.",
      });
    }

    const today = new Date().toISOString().slice(0, 10);
    body.workDates.forEach((workDate, index) => {
      const parsedDate = new Date(`${workDate}T00:00:00.000Z`);
      if (
        !Number.isFinite(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== workDate
      ) {
        context.addIssue({
          code: "custom",
          path: ["workDates", index],
          message: "Enter a valid ISO date.",
        });
      } else if (workDate > today) {
        context.addIssue({
          code: "custom",
          path: ["workDates", index],
          message: "Work dates cannot be in the future.",
        });
      }
    });
  });

type PayoutInsert = {
  project_id: string;
  crew_member_id: string;
  recruiter_id: string;
  payout_type: "daily_wage" | "post_project";
  day_rate: number | null;
  days_worked: number | null;
  work_dates: string[] | null;
  milestone_title: string | null;
  amount_inr: number | null;
  status: "logged" | "pending";
  created_by: string;
};

function insertFailure(code: string) {
  if (code === "42501" || code === "23514" || code === "P0001") {
    return NextResponse.json(
      { data: null, error: "You can't add a payout for this project" },
      { status: 403 },
    );
  }
  if (code.startsWith("23")) {
    return NextResponse.json(
      { data: null, error: "Invalid payout" },
      { status: 400 },
    );
  }
  return NextResponse.json(
    { data: null, error: "Something went wrong" },
    { status: 500 },
  );
}

export async function POST(request: Request) {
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

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { data: null, error: "Invalid JSON body" },
        { status: 400 },
      );
    }

    const validation = createPayoutSchema.safeParse(rawBody);
    if (!validation.success) {
      return NextResponse.json(
        {
          data: null,
          error: validation.error.issues[0]?.message ?? "Invalid request",
        },
        { status: 400 },
      );
    }

    const body = validation.data;
    let insertValues: PayoutInsert;

    if (body.payoutType === "daily_wage") {
      let crewMemberId: string;
      let recruiterId: string;

      if (!body.crewMemberId || body.crewMemberId === user.id) {
        const { data: project, error: projectError } = await supabase
          .from("projects")
          .select("owner_id")
          .eq("id", body.projectId)
          .maybeSingle();
        if (projectError) {
          throw new Error("Could not load project");
        }
        if (!project) {
          return NextResponse.json(
            { data: null, error: "Not found" },
            { status: 404 },
          );
        }
        if (project.owner_id === user.id) {
          return NextResponse.json(
            {
              data: null,
              error: "Choose a crew member other than yourself",
            },
            { status: 400 },
          );
        }

        crewMemberId = user.id;
        recruiterId = project.owner_id;
      } else {
        crewMemberId = body.crewMemberId;
        recruiterId = user.id;
      }

      insertValues = {
        project_id: body.projectId,
        crew_member_id: crewMemberId,
        recruiter_id: recruiterId,
        payout_type: "daily_wage",
        day_rate: body.dayRate,
        days_worked: body.workDates.length,
        work_dates: body.workDates,
        milestone_title: null,
        amount_inr: null,
        status: "logged",
        created_by: user.id,
      };
    } else {
      insertValues = {
        project_id: body.projectId,
        crew_member_id: body.crewMemberId,
        recruiter_id: user.id,
        payout_type: "post_project",
        day_rate: null,
        days_worked: null,
        work_dates: null,
        milestone_title: body.milestoneTitle,
        amount_inr: body.amountInr,
        status: "pending",
        created_by: user.id,
      };
    }

    const { data, error } = await supabase
      .from("project_payouts")
      .insert(insertValues)
      .select("id")
      .single();
    if (error) {
      return insertFailure(error.code);
    }
    if (!data) {
      return NextResponse.json(
        { data: null, error: "Something went wrong" },
        { status: 500 },
      );
    }

    return NextResponse.json(
      { data: { id: data.id }, error: null },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { data: null, error: "Something went wrong" },
      { status: 500 },
    );
  }
}
