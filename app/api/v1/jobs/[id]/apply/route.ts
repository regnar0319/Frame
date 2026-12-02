// Eligibility rule: require 5 verified project credits for non-internship full-time
// jobs or paid jobs. Internships and non-paid non-full-time jobs remain open.
import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const REQUIRED_VERIFIED_CREDITS = 5;

const jobIdSchema = z.string().uuid();
const applicationSchema = z
  .object({
    coverNote: z.string().max(1000).optional(),
  })
  .strict();

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, { params }: RouteContext) {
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

    const { id } = await params;
    const parsedId = jobIdSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { data: null, error: "Invalid job id" },
        { status: 400 },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { data: null, error: "Invalid request body" },
        { status: 400 },
      );
    }
    const validation = applicationSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          data: null,
          error:
            validation.error.issues[0]?.message ?? "Invalid application data",
        },
        { status: 400 },
      );
    }

    const { data: job, error: jobError } = await supabase
      .from("jobs")
      .select("status, engagement, compensation")
      .eq("id", parsedId.data)
      .maybeSingle();
    if (jobError) {
      throw new Error(jobError.message);
    }
    if (job?.status !== "open") {
      return NextResponse.json(
        { data: null, error: "This opportunity is not accepting applications" },
        { status: 409 },
      );
    }

    const isLockedBehindCredits =
      job.engagement !== "internship" &&
      (job.engagement === "full_time" || job.compensation === "paid");
    if (isLockedBehindCredits) {
      let verifiedCreditCount = 0;
      try {
        const { count, error: creditCountError } = await supabase
          .from("project_credits")
          .select("*", { count: "exact", head: true })
          .eq("profile_id", user.id)
          .eq("status", "verified");
        if (creditCountError) {
          return NextResponse.json(
            { data: null, error: "Could not check eligibility" },
            { status: 500 },
          );
        }
        verifiedCreditCount = count ?? 0;
      } catch {
        return NextResponse.json(
          { data: null, error: "Could not check eligibility" },
          { status: 500 },
        );
      }

      if (verifiedCreditCount < REQUIRED_VERIFIED_CREDITS) {
        return NextResponse.json(
          {
            data: null,
            error: {
              message:
                "Complete 5 verified project credits to apply for full-time jobs.",
              code: "ELIGIBILITY_LOCKED",
              currentCount: verifiedCreditCount,
              requiredCount: REQUIRED_VERIFIED_CREDITS,
            },
          },
          { status: 403 },
        );
      }
    }

    const {
      data: existingApplication,
      error: existingApplicationError,
    } = await supabase
      .from("job_applications")
      .select("id, status")
      .eq("job_id", parsedId.data)
      .eq("applicant_id", user.id)
      .maybeSingle();
    if (existingApplicationError) {
      throw new Error(existingApplicationError.message);
    }

    if (existingApplication) {
      if (existingApplication.status !== "withdrawn") {
        return NextResponse.json(
          { data: null, error: "You have already applied" },
          { status: 409 },
        );
      }

      const { error } = await supabase
        .from("job_applications")
        .update({
          status: "submitted",
          ...(validation.data.coverNote !== undefined
            ? { cover_note: validation.data.coverNote }
            : {}),
        })
        .eq("id", existingApplication.id)
        .eq("job_id", parsedId.data)
        .eq("applicant_id", user.id);
      if (error) {
        throw new Error(error.message);
      }

      return NextResponse.json({ data: { ok: true }, error: null });
    }

    const { error } = await supabase.from("job_applications").insert({
      job_id: parsedId.data,
      applicant_id: user.id,
      cover_note: validation.data.coverNote ?? null,
    });
    if (error?.code === "23505") {
      return NextResponse.json(
        { data: null, error: "You have already applied" },
        { status: 409 },
      );
    }
    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json(
      { data: { ok: true }, error: null },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { data: null, error: "Something went wrong" },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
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

    const { id } = await params;
    const parsedId = jobIdSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { data: null, error: "Invalid job id" },
        { status: 400 },
      );
    }

    const { error } = await supabase
      .from("job_applications")
      .update({ status: "withdrawn" })
      .eq("job_id", parsedId.data)
      .eq("applicant_id", user.id);
    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({ data: { ok: true }, error: null });
  } catch {
    return NextResponse.json(
      { data: null, error: "Something went wrong" },
      { status: 500 },
    );
  }
}
