import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "../../../projects/_lib/helpers";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const applyPositionSchema = z.object({
  message: z.string().trim().max(1000).optional(),
});

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { data: null, error: "Invalid position ID" },
        { status: 400 },
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { data: null, error: "Authentication required" },
        { status: 401 },
      );
    }

    // 1. Fetch position and project details
    const { data: position, error: posError } = await supabase
      .from("project_positions")
      .select("id, project_id, department_id, title, status, projects!inner(id, owner_id)")
      .eq("id", id)
      .maybeSingle();

    if (posError) {
      return NextResponse.json(
        { data: null, error: "Could not retrieve position" },
        { status: 500 },
      );
    }

    if (!position) {
      return NextResponse.json(
        { data: null, error: "Position not found" },
        { status: 404 },
      );
    }

    // 2. Check position status
    if (position.status !== "open") {
      return NextResponse.json(
        { data: null, error: "Position is no longer open" },
        { status: 409 },
      );
    }

    // 3. Prevent project owner from applying to their own project
    const project = Array.isArray(position.projects)
      ? position.projects[0]
      : position.projects;

    if (!project || project.owner_id === user.id) {
      return NextResponse.json(
        { data: null, error: "You cannot apply to your own project" },
        { status: 403 },
      );
    }

    const json: unknown = await request.json().catch(() => ({}));
    const parsed = applyPositionSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { data: null, error: parsed.error.issues[0]?.message ?? "Invalid application data" },
        { status: 400 },
      );
    }

    const { message } = parsed.data;
    const trimmedTitle = position.title.trim();

    // 4. Role group check:
    // If the applicant already applied for ANY position in the same project
    // with the same department_id AND title, reject with 409.
    const { data: siblingPositions } = await supabase
      .from("project_positions")
      .select("id, title")
      .eq("project_id", position.project_id)
      .eq("department_id", position.department_id);

    const sameRolePositionIds = (siblingPositions ?? [])
      .filter((p) => p.title.trim().toLowerCase() === trimmedTitle.toLowerCase())
      .map((p) => p.id);

    if (sameRolePositionIds.length > 0) {
      const { data: existingApps } = await supabase
        .from("position_applications")
        .select("id")
        .eq("applicant_id", user.id)
        .in("position_id", sameRolePositionIds)
        .limit(1);

      if (existingApps && existingApps.length > 0) {
        return NextResponse.json(
          { data: null, error: "You've already applied for this role." },
          { status: 409 },
        );
      }
    }

    // 5. Insert application (relies on column default for status = 'submitted')
    const { data: newApp, error: insertError } = await supabase
      .from("position_applications")
      .insert({
        position_id: id,
        applicant_id: user.id,
        message: message || null,
      })
      .select("id, position_id, applicant_id, status, created_at")
      .single();

    if (insertError) {
      // Catch Postgres unique violation (23505) as backstop
      if (insertError.code === "23505") {
        return NextResponse.json(
          { data: null, error: "You've already applied for this role." },
          { status: 409 },
        );
      }

      return NextResponse.json(
        { data: null, error: "Could not submit application" },
        { status: 500 },
      );
    }

    return NextResponse.json(
      { data: { application: newApp }, error: null },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { data: null, error: "An unexpected error occurred while applying" },
      { status: 500 },
    );
  }
}
