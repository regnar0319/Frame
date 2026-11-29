import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { formatLocation } from "../../projects/_lib/helpers";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      if (process.env.NODE_ENV === "development") {
        // Safe prototype fallback in local development
        return NextResponse.json({
          data: {
            owned: [],
            crewing: [
              {
                id: "00000000-0000-4000-8000-000000000030",
                title: "Stories from the coast",
                cover: "/images/coast-cover.jpg",
                type: "short",
                summary: "A tender portrait of a fishing village finding its voice.",
                city: "Kochi",
                state: "Kerala",
                location: "Kochi, Kerala",
                status: "recruiting",
                compensation: "paid",
                startDate: "2027-01-06",
                roleTitle: "Cinematographer",
                departmentName: "Cinematography",
              },
            ],
            applications: [
              {
                id: "app-demo-1",
                status: "submitted",
                createdAt: new Date().toISOString(),
                message: "Looking forward to collaborating on sound recordist position.",
                positionId: "p-open-2",
                positionTitle: "Sound recordist",
                departmentName: "Sound & music",
                project: {
                  id: "00000000-0000-4000-8000-000000000030",
                  title: "Stories from the coast",
                  cover: "/images/coast-cover.jpg",
                  city: "Kochi",
                  state: "Kerala",
                  location: "Kochi, Kerala",
                  status: "recruiting",
                },
              },
            ],
          },
          error: null,
        });
      }

      return NextResponse.json(
        { data: null, error: "Authentication required" },
        { status: 401 },
      );
    }

    // 1. Owned projects
    const { data: ownedProjects, error: ownedError } = await supabase
      .from("projects")
      .select("*")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false });

    if (ownedError) {
      return NextResponse.json(
        { data: null, error: "Could not retrieve owned projects" },
        { status: 500 },
      );
    }

    const ownedList = ownedProjects ?? [];
    const ownedIds = ownedList.map((p) => p.id);

    // Count open positions for owned projects
    const openCountMap = new Map<string, number>();
    if (ownedIds.length > 0) {
      const { data: openPositions } = await supabase
        .from("project_positions")
        .select("project_id")
        .in("project_id", ownedIds)
        .eq("status", "open");

      for (const pos of openPositions ?? []) {
        openCountMap.set(pos.project_id, (openCountMap.get(pos.project_id) ?? 0) + 1);
      }
    }

    const formattedOwned = ownedList.map((p) => ({
      id: p.id,
      title: p.title,
      cover: p.cover_url,
      type: p.type,
      summary: p.summary,
      city: p.city,
      state: p.state,
      location: formatLocation(p.city, p.state),
      status: p.status,
      compensation: p.compensation,
      startDate: p.start_date,
      commitments: p.commitments ?? [],
      openPositionsCount: openCountMap.get(p.id) ?? 0,
      createdAt: p.created_at,
    }));

    // 2. Crewing projects (confirmed positions where profile_id = user.id)
    const { data: crewingPositions, error: crewingError } = await supabase
      .from("project_positions")
      .select(`
        id,
        title,
        department_id,
        status,
        project_id,
        departments ( id, name ),
        projects (
          id,
          title,
          cover_url,
          type,
          summary,
          city,
          state,
          status,
          compensation,
          start_date
        )
      `)
      .eq("profile_id", user.id)
      .eq("status", "confirmed");

    if (crewingError) {
      return NextResponse.json(
        { data: null, error: "Could not retrieve crewed projects" },
        { status: 500 },
      );
    }

    const formattedCrewing = (crewingPositions ?? []).map((cp) => {
      const proj = Array.isArray(cp.projects) ? cp.projects[0] : cp.projects;
      const dept = Array.isArray(cp.departments) ? cp.departments[0] : cp.departments;
      return {
        id: proj?.id ?? cp.project_id,
        title: proj?.title ?? "Untitled Project",
        cover: proj?.cover_url ?? null,
        type: proj?.type ?? null,
        summary: proj?.summary ?? null,
        city: proj?.city ?? null,
        state: proj?.state ?? null,
        location: formatLocation(proj?.city, proj?.state),
        status: proj?.status ?? null,
        compensation: proj?.compensation ?? null,
        startDate: proj?.start_date ?? null,
        roleTitle: cp.title,
        departmentName: dept?.name ?? "Department",
        positionId: cp.id,
      };
    });

    // 3. User's position applications
    const { data: myApps, error: appsError } = await supabase
      .from("position_applications")
      .select(`
        id,
        status,
        created_at,
        message,
        position_id,
        project_positions (
          id,
          title,
          department_id,
          project_id,
          departments ( id, name ),
          projects (
            id,
            title,
            cover_url,
            city,
            state,
            status
          )
        )
      `)
      .eq("applicant_id", user.id)
      .order("created_at", { ascending: false });

    if (appsError) {
      return NextResponse.json(
        { data: null, error: "Could not retrieve applications" },
        { status: 500 },
      );
    }

    const formattedApps = (myApps ?? []).map((app) => {
      const pos = Array.isArray(app.project_positions)
        ? app.project_positions[0]
        : app.project_positions;
      const dept = pos
        ? Array.isArray(pos.departments)
          ? pos.departments[0]
          : pos.departments
        : null;
      const proj = pos
        ? Array.isArray(pos.projects)
          ? pos.projects[0]
          : pos.projects
        : null;

      return {
        id: app.id,
        status: app.status ?? "submitted",
        createdAt: app.created_at,
        message: app.message,
        positionId: app.position_id,
        positionTitle: pos?.title ?? "Position",
        departmentName: dept?.name ?? "Department",
        project: {
          id: proj?.id ?? pos?.project_id ?? "",
          title: proj?.title ?? "Project",
          cover: proj?.cover_url ?? null,
          city: proj?.city ?? null,
          state: proj?.state ?? null,
          location: formatLocation(proj?.city, proj?.state),
          status: proj?.status ?? null,
        },
      };
    });

    return NextResponse.json({
      data: {
        owned: formattedOwned,
        crewing: formattedCrewing,
        applications: formattedApps,
      },
      error: null,
    });
  } catch {
    return NextResponse.json(
      { data: null, error: "An unexpected error occurred while fetching collaborations" },
      { status: 500 },
    );
  }
}
