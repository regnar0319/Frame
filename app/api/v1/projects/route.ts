import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  formatLocation,
  projectTypeEnum,
  projectStatusEnum,
  compTypeEnum,
  commitmentEnum,
  type ProjectListItem,
} from "./_lib/helpers";

const getProjectsQuerySchema = z.object({
  tab: z.enum(["discover", "mine", "saved"]).default("discover"),
  department: z.string().optional(),
  city: z.string().optional(),
  compensation: compTypeEnum.optional(),
  status: projectStatusEnum.optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const createProjectSchema = z.object({
  title: z.string().trim().min(1, "Project title is required").max(200),
  type: projectTypeEnum.default("short"),
  summary: z.string().trim().max(2000).nullable().optional(),
  city: z.string().trim().min(1, "City is required"),
  state: z.string().trim().nullable().optional(),
  compensation: compTypeEnum.default("paid"),
  startMonth: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "startMonth must be in YYYY-MM format"),
  commitments: z.array(commitmentEnum).default([]),
  positions: z
    .array(
      z.object({
        departmentId: z.number().int().positive("Department ID is required"),
        roleTitle: z.string().trim().min(1, "Role title is required"),
        slots: z.number().int().min(1).max(10).default(1),
      }),
    )
    .default([]),
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = getProjectsQuerySchema.safeParse(
      Object.fromEntries(searchParams.entries()),
    );

    if (!parsed.success) {
      return NextResponse.json(
        { data: null, error: parsed.error.issues[0]?.message ?? "Invalid query parameters" },
        { status: 400 },
      );
    }

    const { tab, department, city, compensation, status, cursor, limit } = parsed.data;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // In production, 'mine' and 'saved' require authentication
    if (!user && (tab === "mine" || tab === "saved")) {
      if (process.env.NODE_ENV !== "development") {
        return NextResponse.json(
          { data: null, error: "Authentication required" },
          { status: 401 },
        );
      }
    }

    let targetProjectIds: string[] | null = null;

    if (tab === "mine") {
      if (!user) {
        return NextResponse.json({ data: [], error: null, nextCursor: null });
      }
      // Projects I own
      const { data: ownedProjects } = await supabase
        .from("projects")
        .select("id")
        .eq("owner_id", user.id);

      // Projects where I am confirmed crew
      const { data: crewPositions } = await supabase
        .from("project_positions")
        .select("project_id")
        .eq("profile_id", user.id)
        .eq("status", "confirmed");

      const ownedIds = (ownedProjects ?? []).map((p) => p.id);
      const crewIds = (crewPositions ?? []).map((p) => p.project_id);
      targetProjectIds = Array.from(new Set([...ownedIds, ...crewIds]));

      if (targetProjectIds.length === 0) {
        return NextResponse.json({ data: [], error: null, nextCursor: null });
      }
    } else if (tab === "saved") {
      if (!user) {
        return NextResponse.json({ data: [], error: null, nextCursor: null });
      }
      const { data: bookmarkedRows } = await supabase
        .from("bookmarks")
        .select("target_id")
        .eq("user_id", user.id)
        .eq("target_type", "project");

      targetProjectIds = (bookmarkedRows ?? []).map((b) => b.target_id);
      if (targetProjectIds.length === 0) {
        return NextResponse.json({ data: [], error: null, nextCursor: null });
      }
    }

    // Filter by department by querying project_positions first if specified
    if (department) {
      let deptQuery = supabase.from("project_positions").select("project_id");
      const deptNum = Number(department);
      if (!Number.isNaN(deptNum)) {
        deptQuery = deptQuery.eq("department_id", deptNum);
      } else {
        const { data: deptRow } = await supabase
          .from("departments")
          .select("id")
          .eq("slug", department)
          .maybeSingle();
        if (deptRow) {
          deptQuery = deptQuery.eq("department_id", deptRow.id);
        }
      }
      const { data: matchingPositions } = await deptQuery;
      const deptProjectIds = (matchingPositions ?? []).map((m) => m.project_id);
      if (deptProjectIds.length === 0) {
        return NextResponse.json({ data: [], error: null, nextCursor: null });
      }
      targetProjectIds = targetProjectIds
        ? targetProjectIds.filter((id) => deptProjectIds.includes(id))
        : deptProjectIds;
    }

    let query = supabase
      .from("projects")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit + 1);

    if (tab === "discover") {
      query = query.eq("is_published", true).eq("status", "recruiting");
    }

    if (targetProjectIds !== null) {
      query = query.in("id", targetProjectIds);
    }

    if (city) {
      query = query.ilike("city", `%${city.trim()}%`);
    }

    if (compensation) {
      query = query.eq("compensation", compensation);
    }

    if (status && tab !== "discover") {
      query = query.eq("status", status);
    }

    if (cursor) {
      query = query.lt("created_at", cursor);
    }

    const { data: rawProjects, error } = await query;

    if (error) {
      return NextResponse.json(
        { data: null, error: "Could not retrieve projects" },
        { status: 500 },
      );
    }

    const projectsList = rawProjects ?? [];

    // Development fallback if DB is empty (unseeded)
    if (projectsList.length === 0 && process.env.NODE_ENV === "development" && !cursor && tab === "discover") {
      const demoItem: ProjectListItem = {
        id: "00000000-0000-4000-8000-000000000030",
        cover: "/images/coast-cover.jpg",
        title: "Stories from the coast",
        type: "short",
        summary: "A tender portrait of a fishing village finding its voice. Join a cross-disciplinary crew making cinema with care.",
        city: "Kochi",
        state: "Kerala",
        location: "Kochi, Kerala",
        compensation: "paid",
        startDate: "2027-01-06",
        status: "recruiting",
        commitments: ["fair_pay", "safe_sets", "inclusive_crews", "credit_for_all"],
        owner: {
          id: "00000000-0000-4000-8000-000000000010",
          name: "Arjun Sen",
          username: "arjun",
          avatarUrl: "/images/dev.jpg",
        },
        openPositionsCount: 4,
      };
      return NextResponse.json({
        data: [demoItem],
        error: null,
        nextCursor: null,
      });
    }

    const hasMore = projectsList.length > limit;
    const itemsToReturn = hasMore ? projectsList.slice(0, limit) : projectsList;
    const nextCursor = hasMore
      ? itemsToReturn[itemsToReturn.length - 1]?.created_at ?? null
      : null;

    if (itemsToReturn.length === 0) {
      return NextResponse.json({ data: [], error: null, nextCursor: null });
    }

    // Batched enrichment: owner profiles and open positions count
    const projectIds = itemsToReturn.map((p) => p.id);
    const ownerIds = Array.from(new Set(itemsToReturn.map((p) => p.owner_id)));

    const [{ data: owners }, { data: openPositions }] = await Promise.all([
      supabase.from("profiles").select("id, full_name, username, avatar_url").in("id", ownerIds),
      supabase.from("project_positions").select("project_id").in("project_id", projectIds).eq("status", "open"),
    ]);

    const ownerMap = new Map((owners ?? []).map((o) => [o.id, o]));
    const openCountMap = new Map<string, number>();
    for (const pos of openPositions ?? []) {
      openCountMap.set(pos.project_id, (openCountMap.get(pos.project_id) ?? 0) + 1);
    }

    const formatted: ProjectListItem[] = itemsToReturn.map((p) => {
      const owner = ownerMap.get(p.owner_id);
      return {
        id: p.id,
        cover: p.cover_url,
        title: p.title,
        type: p.type,
        summary: p.summary,
        city: p.city,
        state: p.state,
        location: formatLocation(p.city, p.state),
        compensation: p.compensation,
        startDate: p.start_date,
        status: p.status,
        commitments: p.commitments ?? [],
        owner: {
          id: p.owner_id,
          name: owner?.full_name ?? "Crewline Member",
          username: owner?.username ?? "member",
          avatarUrl: owner?.avatar_url ?? null,
        },
        openPositionsCount: openCountMap.get(p.id) ?? 0,
      };
    });

    return NextResponse.json({
      data: formatted,
      error: null,
      nextCursor,
    });
  } catch {
    return NextResponse.json(
      { data: null, error: "An unexpected error occurred while fetching projects" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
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

    const json: unknown = await request.json().catch(() => null);
    const parsed = createProjectSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { data: null, error: parsed.error.issues[0]?.message ?? "Invalid project payload" },
        { status: 400 },
      );
    }

    const {
      title,
      type,
      summary,
      city,
      state,
      compensation,
      startMonth,
      commitments,
      positions,
    } = parsed.data;

    const startDate = `${startMonth}-01`;

    // 1. Insert the project row
    const { data: newProject, error: projectError } = await supabase
      .from("projects")
      .insert({
        owner_id: user.id,
        title,
        type,
        summary: summary || null,
        city,
        state: state || null,
        compensation,
        start_date: startDate,
        commitments,
        is_published: true,
        status: "recruiting",
      })
      .select("id")
      .single();

    if (projectError || !newProject) {
      return NextResponse.json(
        { data: null, error: "Could not create project" },
        { status: 500 },
      );
    }

    // 2. Prepare position rows (one row per slot)
    const positionRows: Array<{
      project_id: string;
      department_id: number;
      title: string;
      status: "open";
    }> = [];

    for (const item of positions) {
      const trimmedTitle = item.roleTitle.trim();
      for (let s = 0; s < item.slots; s++) {
        positionRows.push({
          project_id: newProject.id,
          department_id: item.departmentId,
          title: trimmedTitle,
          status: "open",
        });
      }
    }

    // 3. Insert positions if any were specified
    if (positionRows.length > 0) {
      const { error: positionsError } = await supabase
        .from("project_positions")
        .insert(positionRows);

      if (positionsError) {
        // Rollback: attempt to delete the newly created project row
        try {
          await supabase.from("projects").delete().eq("id", newProject.id);
        } catch {
          // Cleanup best-effort
        }

        return NextResponse.json(
          { data: null, error: "Could not create project positions" },
          { status: 500 },
        );
      }
    }

    return NextResponse.json(
      { data: { id: newProject.id }, error: null },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { data: null, error: "An unexpected error occurred while creating project" },
      { status: 500 },
    );
  }
}
