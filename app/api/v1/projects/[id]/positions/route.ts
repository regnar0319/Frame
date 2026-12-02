import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "../../_lib/helpers";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const addPositionsSchema = z.object({
  departmentId: z.number().int().positive("Department ID is required"),
  roleTitle: z.string().trim().min(1, "Role title is required"),
  slots: z.number().int().min(1).max(10).default(1),
  description: z.string().trim().max(1000).nullable().optional(),
  payNote: z.string().trim().max(500).nullable().optional(),
});

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { data: null, error: "Invalid project ID" },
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

    // Owner only check
    const { data: project, error: checkError } = await supabase
      .from("projects")
      .select("id, owner_id")
      .eq("id", id)
      .maybeSingle();

    if (checkError) {
      return NextResponse.json(
        { data: null, error: "Could not retrieve project" },
        { status: 500 },
      );
    }

    if (!project) {
      return NextResponse.json(
        { data: null, error: "Project not found" },
        { status: 404 },
      );
    }

    if (project.owner_id !== user.id) {
      return NextResponse.json(
        { data: null, error: "You are not authorized to add positions to this project" },
        { status: 403 },
      );
    }

    const json: unknown = await request.json().catch(() => null);
    const parsed = addPositionsSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { data: null, error: parsed.error.issues[0]?.message ?? "Invalid position payload" },
        { status: 400 },
      );
    }

    const { departmentId, roleTitle, slots, description, payNote } = parsed.data;
    const trimmedTitle = roleTitle.trim();

    const positionRows = [];
    for (let s = 0; s < slots; s++) {
      positionRows.push({
        project_id: id,
        department_id: departmentId,
        title: trimmedTitle,
        description: description || null,
        pay_note: payNote || null,
        status: "open" as const,
      });
    }

    const { data: inserted, error: insertError } = await supabase
      .from("project_positions")
      .insert(positionRows)
      .select("id, department_id, title, status, created_at");

    if (insertError) {
      return NextResponse.json(
        { data: null, error: "Could not create positions" },
        { status: 500 },
      );
    }

    return NextResponse.json(
      { data: { positions: inserted ?? [] }, error: null },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { data: null, error: "An unexpected error occurred while adding positions" },
      { status: 500 },
    );
  }
}
