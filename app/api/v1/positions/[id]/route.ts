import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  uuidSchema,
  positionStatusEnum,
} from "../../projects/_lib/helpers";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const updatePositionSchema = z.object({
  title: z.string().trim().min(1).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  payNote: z.string().trim().max(500).nullable().optional(),
  status: positionStatusEnum.optional(),
  profileId: uuidSchema.nullable().optional(),
});

export async function PATCH(request: NextRequest, context: RouteContext) {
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

    // Check position and project ownership
    const { data: position, error: checkError } = await supabase
      .from("project_positions")
      .select("id, project_id, projects!inner(id, owner_id)")
      .eq("id", id)
      .maybeSingle();

    if (checkError) {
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

    const project = Array.isArray(position.projects)
      ? position.projects[0]
      : position.projects;

    if (!project || project.owner_id !== user.id) {
      return NextResponse.json(
        { data: null, error: "You are not authorized to edit positions on this project" },
        { status: 403 },
      );
    }

    const json: unknown = await request.json().catch(() => null);
    const parsed = updatePositionSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { data: null, error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
        { status: 400 },
      );
    }

    const { title, description, payNote, status, profileId } = parsed.data;

    const updateData: {
      title?: string;
      description?: string | null;
      pay_note?: string | null;
      status?: z.infer<typeof positionStatusEnum>;
      profile_id?: string | null;
    } = {};

    if (title !== undefined) updateData.title = title.trim();
    if (description !== undefined) updateData.description = description;
    if (payNote !== undefined) updateData.pay_note = payNote;
    if (status !== undefined) updateData.status = status;
    if (profileId !== undefined) updateData.profile_id = profileId;

    const { data: updatedPosition, error: updateError } = await supabase
      .from("project_positions")
      .update(updateData)
      .eq("id", id)
      .select("*")
      .single();

    if (updateError || !updatedPosition) {
      return NextResponse.json(
        { data: null, error: "Could not update position" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      data: updatedPosition,
      error: null,
    });
  } catch {
    return NextResponse.json(
      { data: null, error: "An unexpected error occurred while updating position" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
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

    // Check position and project ownership
    const { data: position, error: checkError } = await supabase
      .from("project_positions")
      .select("id, project_id, projects!inner(id, owner_id)")
      .eq("id", id)
      .maybeSingle();

    if (checkError) {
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

    const project = Array.isArray(position.projects)
      ? position.projects[0]
      : position.projects;

    if (!project || project.owner_id !== user.id) {
      return NextResponse.json(
        { data: null, error: "You are not authorized to delete positions on this project" },
        { status: 403 },
      );
    }

    const { error: deleteError } = await supabase
      .from("project_positions")
      .delete()
      .eq("id", id);

    if (deleteError) {
      return NextResponse.json(
        { data: null, error: "Could not delete position" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      data: { success: true },
      error: null,
    });
  } catch {
    return NextResponse.json(
      { data: null, error: "An unexpected error occurred while deleting position" },
      { status: 500 },
    );
  }
}
