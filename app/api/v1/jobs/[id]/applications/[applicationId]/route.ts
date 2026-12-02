import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

const idSchema = z.string().uuid();
const applicationStatuses = [
  "submitted",
  "reviewing",
  "shortlisted",
  "interviewing",
  "offered",
  "rejected",
] as const;

const patchSchema = z
  .object({
    status: z.enum(applicationStatuses).optional(),
    interviewAt: z
      .string()
      .refine(
        (value) =>
          Number.isFinite(new Date(value).getTime()) &&
          /(?:Z|[+-]\d{2}:\d{2})$/i.test(value),
        "Enter an ISO datetime.",
      )
      .nullable()
      .optional(),
    note: z.string().trim().min(1).max(1000).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (
      value.status === undefined &&
      value.interviewAt === undefined &&
      value.note === undefined
    ) {
      context.addIssue({
        code: "custom",
        message: "Provide at least one field to update.",
      });
    }
  });

type RouteContext = {
  params: Promise<{ id: string; applicationId: string }>;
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

    const { id: rawJobId, applicationId: rawApplicationId } = await params;
    const parsedJobId = idSchema.safeParse(rawJobId);
    if (!parsedJobId.success) {
      return NextResponse.json(
        {
          data: null,
          error: parsedJobId.error.issues[0]?.message ?? "Invalid job ID",
        },
        { status: 400 },
      );
    }
    const parsedApplicationId = idSchema.safeParse(rawApplicationId);
    if (!parsedApplicationId.success) {
      return NextResponse.json(
        {
          data: null,
          error:
            parsedApplicationId.error.issues[0]?.message ??
            "Invalid application ID",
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
    const validation = patchSchema.safeParse(rawBody);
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
      .select("id, organization_id")
      .eq("id", parsedJobId.data)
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

    const { data: application, error: applicationError } = await supabase
      .from("job_applications")
      .select("id")
      .eq("id", parsedApplicationId.data)
      .eq("job_id", job.id)
      .maybeSingle();
    if (applicationError) {
      throw new Error(applicationError.message);
    }
    if (!application) {
      return NextResponse.json(
        { data: null, error: "Not found" },
        { status: 404 },
      );
    }

    if (
      validation.data.status !== undefined ||
      validation.data.interviewAt !== undefined
    ) {
      const update: Database["public"]["Tables"]["job_applications"]["Update"] =
        {};
      if (validation.data.status !== undefined) {
        update.status = validation.data.status;
      }
      if (validation.data.interviewAt !== undefined) {
        update.interview_at = validation.data.interviewAt;
      }
      const { data: updatedApplication, error: updateError } = await supabase
        .from("job_applications")
        .update(update)
        .eq("id", parsedApplicationId.data)
        .eq("job_id", job.id)
        .select("id")
        .maybeSingle();
      if (updateError) {
        throw new Error(updateError.message);
      }
      if (!updatedApplication) {
        return NextResponse.json(
          { data: null, error: "Not found" },
          { status: 404 },
        );
      }
    }

    if (validation.data.note !== undefined) {
      const { error: noteError } = await supabase
        .from("application_notes")
        .insert({
          application_id: parsedApplicationId.data,
          author_id: user.id,
          body: validation.data.note,
        });
      if (noteError) {
        throw new Error(noteError.message);
      }
    }

    return NextResponse.json({ data: { ok: true }, error: null });
  } catch {
    return NextResponse.json(
      { data: null, error: "Something went wrong" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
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

    const { id: rawJobId, applicationId: rawApplicationId } = await params;
    const parsedJobId = idSchema.safeParse(rawJobId);
    if (!parsedJobId.success) {
      return NextResponse.json(
        {
          data: null,
          error: parsedJobId.error.issues[0]?.message ?? "Invalid job ID",
        },
        { status: 400 },
      );
    }
    const parsedApplicationId = idSchema.safeParse(rawApplicationId);
    if (!parsedApplicationId.success) {
      return NextResponse.json(
        {
          data: null,
          error:
            parsedApplicationId.error.issues[0]?.message ??
            "Invalid application ID",
        },
        { status: 400 },
      );
    }
    const parsedNoteId = idSchema.safeParse(
      new URL(request.url).searchParams.get("noteId"),
    );
    if (!parsedNoteId.success) {
      return NextResponse.json(
        {
          data: null,
          error: parsedNoteId.error.issues[0]?.message ?? "Invalid note ID",
        },
        { status: 400 },
      );
    }

    const { data: job, error: jobError } = await supabase
      .from("jobs")
      .select("id, organization_id")
      .eq("id", parsedJobId.data)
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

    const { data: application, error: applicationError } = await supabase
      .from("job_applications")
      .select("id")
      .eq("id", parsedApplicationId.data)
      .eq("job_id", job.id)
      .maybeSingle();
    if (applicationError) {
      throw new Error(applicationError.message);
    }
    if (!application) {
      return NextResponse.json(
        { data: null, error: "Not found" },
        { status: 404 },
      );
    }

    const { data: deletedNote, error: deleteError } = await supabase
      .from("application_notes")
      .delete()
      .eq("id", parsedNoteId.data)
      .eq("application_id", application.id)
      .select("id")
      .maybeSingle();
    if (deleteError) {
      throw new Error(deleteError.message);
    }
    if (!deletedNote) {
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
