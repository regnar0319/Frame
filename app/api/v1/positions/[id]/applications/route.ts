import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "../../../projects/_lib/helpers";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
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
    const { data: position, error: posError } = await supabase
      .from("project_positions")
      .select("id, project_id, title, projects!inner(id, owner_id)")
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

    const project = Array.isArray(position.projects)
      ? position.projects[0]
      : position.projects;

    if (!project || project.owner_id !== user.id) {
      return NextResponse.json(
        { data: null, error: "You are not authorized to view applications for this position" },
        { status: 403 },
      );
    }

    // Query applications for this position
    const { data: applications, error: appsError } = await supabase
      .from("position_applications")
      .select("*")
      .eq("position_id", id)
      .order("created_at", { ascending: false });

    if (appsError) {
      return NextResponse.json(
        { data: null, error: "Could not retrieve applications" },
        { status: 500 },
      );
    }

    const appList = applications ?? [];
    if (appList.length === 0) {
      return NextResponse.json({ data: [], error: null });
    }

    // Batched query for applicant profiles
    const applicantIds = Array.from(new Set(appList.map((a) => a.applicant_id)));
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, username, avatar_url, headline, primary_role, city, is_verified")
      .in("id", applicantIds);

    const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

    const enriched = appList.map((app) => {
      const prof = profileMap.get(app.applicant_id);
      return {
        id: app.id,
        positionId: app.position_id,
        applicantId: app.applicant_id,
        message: app.message,
        status: app.status,
        createdAt: app.created_at,
        applicant: {
          id: app.applicant_id,
          name: prof?.full_name ?? "Applicant",
          username: prof?.username ?? "user",
          avatarUrl: prof?.avatar_url ?? null,
          headline: prof?.headline ?? null,
          primaryRole: prof?.primary_role ?? null,
          city: prof?.city ?? null,
          isVerified: prof?.is_verified ?? false,
        },
      };
    });

    return NextResponse.json({
      data: enriched,
      error: null,
    });
  } catch {
    return NextResponse.json(
      { data: null, error: "An unexpected error occurred while fetching applications" },
      { status: 500 },
    );
  }
}
