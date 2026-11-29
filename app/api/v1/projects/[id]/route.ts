import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  formatLocation,
  uuidSchema,
  projectTypeEnum,
  projectStatusEnum,
  compTypeEnum,
  commitmentEnum,
} from "../_lib/helpers";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const updateProjectSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  type: projectTypeEnum.optional(),
  summary: z.string().trim().max(2000).nullable().optional(),
  coverUrl: z.string().trim().nullable().optional(),
  city: z.string().trim().min(1).optional(),
  state: z.string().trim().nullable().optional(),
  compensation: compTypeEnum.optional(),
  status: projectStatusEnum.optional(),
  startMonth: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "startMonth must be in YYYY-MM format")
    .optional(),
  commitments: z.array(commitmentEnum).optional(),
  isPublished: z.boolean().optional(),
});

// NOTE on production access:
// This GET handler is fully public-capable and operates without requiring a session.
// In production, public browser navigation to /projects/[id] requires middleware alignment
// because middleware currently redirects unauthenticated visitors on non-whitelisted paths.
export async function GET(request: NextRequest, context: RouteContext) {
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

    // 1. Fetch project
    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (projectError) {
      return NextResponse.json(
        { data: null, error: "Could not retrieve project" },
        { status: 500 },
      );
    }

    if (!project) {
      // In development fallback, if demo project requested
      if (process.env.NODE_ENV === "development" && id === "00000000-0000-4000-8000-000000000030") {
        return NextResponse.json({
          data: {
            id,
            title: "Stories from the coast",
            type: "short",
            summary: "A tender portrait of a fishing village finding its voice. Join a cross-disciplinary crew making cinema with care.",
            coverUrl: "/images/coast-cover.jpg",
            city: "Kochi",
            state: "Kerala",
            location: "Kochi, Kerala",
            compensation: "paid",
            startDate: "2027-01-06",
            status: "recruiting",
            isPublished: true,
            commitments: ["fair_pay", "safe_sets", "inclusive_crews", "credit_for_all"],
            owner: {
              id: "00000000-0000-4000-8000-000000000010",
              name: "Arjun Sen",
              username: "arjun",
              avatarUrl: "/images/dev.jpg",
            },
            confirmed: [
              {
                positionId: "p-conf-1",
                departmentId: 2,
                departmentName: "Direction",
                title: "Director",
                profile: {
                  id: "00000000-0000-4000-8000-000000000010",
                  name: "Arjun Sen",
                  username: "arjun",
                  avatar: "/images/dev.jpg",
                },
              },
              {
                positionId: "p-conf-2",
                departmentId: 3,
                departmentName: "Cinematography",
                title: "Cinematographer",
                profile: {
                  id: "00000000-0000-4000-8000-000000000011",
                  name: "Aditi Rao",
                  username: "aditi",
                  avatar: "/images/aditi.jpg",
                },
              },
            ],
            openGroups: [
              {
                departmentId: 5,
                departmentName: "Editing",
                title: "Editor",
                openCount: 1,
                openPositionIds: ["p-open-1"],
              },
              {
                departmentId: 8,
                departmentName: "Sound & music",
                title: "Sound recordist",
                openCount: 1,
                openPositionIds: ["p-open-2"],
              },
              {
                departmentId: 12,
                departmentName: "Costume & styling",
                title: "Costume designer",
                openCount: 1,
                openPositionIds: ["p-open-3"],
              },
              {
                departmentId: 14,
                departmentName: "Production crew",
                title: "Production crew",
                openCount: 1,
                openPositionIds: ["p-open-4"],
              },
            ],
            viewerAppliedPositionIds: [],
            credits: [],
          },
          error: null,
        });
      }

      return NextResponse.json(
        { data: null, error: "Project not found" },
        { status: 404 },
      );
    }

    // 2. Fetch owner profile
    const { data: ownerProfile } = await supabase
      .from("profiles")
      .select("id, full_name, username, avatar_url")
      .eq("id", project.owner_id)
      .maybeSingle();

    // 3. Batched query on project_positions with departments and confirmed profiles
    const { data: positions } = await supabase
      .from("project_positions")
      .select(`
        id,
        department_id,
        title,
        status,
        profile_id,
        description,
        pay_note,
        created_at,
        departments ( id, name, slug ),
        profiles ( id, full_name, username, avatar_url )
      `)
      .eq("project_id", id);

    const posList = positions ?? [];

    // Confirmed rows: individual entries, never grouped
    const confirmed = posList
      .filter((p) => p.status === "confirmed")
      .map((p) => {
        const dept = Array.isArray(p.departments) ? p.departments[0] : p.departments;
        const prof = Array.isArray(p.profiles) ? p.profiles[0] : p.profiles;
        return {
          positionId: p.id,
          departmentId: p.department_id,
          departmentName: dept?.name ?? "Department",
          title: p.title,
          profile: {
            id: prof?.id ?? p.profile_id ?? "",
            name: prof?.full_name ?? "Confirmed Member",
            username: prof?.username ?? "member",
            avatar: prof?.avatar_url ?? null,
          },
        };
      });

    // Open rows: group by BOTH department_id AND trimmed title
    const openRows = posList.filter((p) => p.status === "open");
    const openGroupMap = new Map<
      string,
      {
        departmentId: number;
        departmentName: string;
        title: string;
        openPositionIds: string[];
      }
    >();

    for (const p of openRows) {
      const dept = Array.isArray(p.departments) ? p.departments[0] : p.departments;
      const deptName = dept?.name ?? "Department";
      const trimmedTitle = p.title.trim();
      const groupKey = `${p.department_id}::${trimmedTitle.toLowerCase()}`;

      const existing = openGroupMap.get(groupKey);
      if (existing) {
        existing.openPositionIds.push(p.id);
      } else {
        openGroupMap.set(groupKey, {
          departmentId: p.department_id,
          departmentName: deptName,
          title: trimmedTitle,
          openPositionIds: [p.id],
        });
      }
    }

    // Sort open groups by department_id, then title
    const openGroups = Array.from(openGroupMap.values())
      .map((g) => ({
        departmentId: g.departmentId,
        departmentName: g.departmentName,
        title: g.title,
        openCount: g.openPositionIds.length,
        openPositionIds: g.openPositionIds,
      }))
      .sort((a, b) => {
        if (a.departmentId !== b.departmentId) {
          return a.departmentId - b.departmentId;
        }
        return a.title.localeCompare(b.title);
      });

    // 4. Viewer applications (if authenticated)
    let viewerAppliedPositionIds: string[] = [];
    if (user && posList.length > 0) {
      const allPosIds = posList.map((p) => p.id);
      const { data: viewerApps } = await supabase
        .from("position_applications")
        .select("position_id")
        .eq("applicant_id", user.id)
        .in("position_id", allPosIds);

      viewerAppliedPositionIds = (viewerApps ?? []).map((a) => a.position_id);
    }

    // 5. Verified project credits only
    const { data: credits } = await supabase
      .from("project_credits")
      .select(`
        id,
        role_title,
        year,
        note,
        status,
        is_selected,
        department_id,
        profile_id,
        departments ( id, name ),
        profiles ( id, full_name, username, avatar_url )
      `)
      .eq("project_id", id)
      .eq("status", "verified");

    return NextResponse.json({
      data: {
        id: project.id,
        title: project.title,
        type: project.type,
        summary: project.summary,
        coverUrl: project.cover_url,
        city: project.city,
        state: project.state,
        location: formatLocation(project.city, project.state),
        compensation: project.compensation,
        startDate: project.start_date,
        status: project.status,
        isPublished: project.is_published,
        commitments: project.commitments ?? [],
        owner: {
          id: project.owner_id,
          name: ownerProfile?.full_name ?? "Project Owner",
          username: ownerProfile?.username ?? "owner",
          avatarUrl: ownerProfile?.avatar_url ?? null,
        },
        confirmed,
        openGroups,
        viewerAppliedPositionIds,
        credits: credits ?? [],
      },
      error: null,
    });
  } catch {
    return NextResponse.json(
      { data: null, error: "An unexpected error occurred while fetching project details" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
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

    // Check project existence and ownership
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
        { data: null, error: "You are not authorized to edit this project" },
        { status: 403 },
      );
    }

    const json: unknown = await request.json().catch(() => null);
    const parsed = updateProjectSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { data: null, error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
        { status: 400 },
      );
    }

    const {
      title,
      type,
      summary,
      coverUrl,
      city,
      state,
      compensation,
      status,
      startMonth,
      commitments,
      isPublished,
    } = parsed.data;

    const updateData: {
      title?: string;
      type?: z.infer<typeof projectTypeEnum>;
      summary?: string | null;
      cover_url?: string | null;
      city?: string;
      state?: string | null;
      compensation?: z.infer<typeof compTypeEnum>;
      status?: z.infer<typeof projectStatusEnum>;
      start_date?: string;
      commitments?: Array<z.infer<typeof commitmentEnum>>;
      is_published?: boolean;
    } = {};

    if (title !== undefined) updateData.title = title;
    if (type !== undefined) updateData.type = type;
    if (summary !== undefined) updateData.summary = summary;
    if (coverUrl !== undefined) updateData.cover_url = coverUrl;
    if (city !== undefined) updateData.city = city;
    if (state !== undefined) updateData.state = state;
    if (compensation !== undefined) updateData.compensation = compensation;
    if (status !== undefined) updateData.status = status;
    if (startMonth !== undefined) updateData.start_date = `${startMonth}-01`;
    if (commitments !== undefined) updateData.commitments = commitments;
    if (isPublished !== undefined) updateData.is_published = isPublished;

    const { data: updatedProject, error: updateError } = await supabase
      .from("projects")
      .update(updateData)
      .eq("id", id)
      .select("*")
      .single();

    if (updateError || !updatedProject) {
      return NextResponse.json(
        { data: null, error: "Could not update project" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      data: updatedProject,
      error: null,
    });
  } catch {
    return NextResponse.json(
      { data: null, error: "An unexpected error occurred while updating project" },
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

    // Check project existence and ownership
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
        { data: null, error: "You are not authorized to delete this project" },
        { status: 403 },
      );
    }

    const { error: deleteError } = await supabase
      .from("projects")
      .delete()
      .eq("id", id);

    if (deleteError) {
      return NextResponse.json(
        { data: null, error: "Could not delete project" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      data: { success: true },
      error: null,
    });
  } catch {
    return NextResponse.json(
      { data: null, error: "An unexpected error occurred while deleting project" },
      { status: 500 },
    );
  }
}
