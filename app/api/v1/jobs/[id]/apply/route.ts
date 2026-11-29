import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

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
      .select("status")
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
