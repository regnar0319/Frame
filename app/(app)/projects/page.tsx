import Link from "next/link";
import { Plus, Check, Bookmark, FolderKanban } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { ProjectCard, COMMITMENT_LABELS } from "@/components/features/ProjectCard";
import { PositionCard } from "@/components/features/PositionCard";
import { ProjectTabs } from "@/components/features/ProjectTabs";
import { formatLocation, type DbProject } from "@/app/api/v1/projects/_lib/helpers";

interface PageProps {
  searchParams: Promise<{
    tab?: string;
  }>;
}

export default async function ProjectsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const currentTab = params?.tab === "saved" ? "saved" : "discover";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // -------------------------------------------------------------
  // TAB: SAVED PROJECTS
  // -------------------------------------------------------------
  if (currentTab === "saved") {
    let savedProjects: DbProject[] = [];

    if (user) {
      const { data: bookmarkedRows } = await supabase
        .from("bookmarks")
        .select("target_id")
        .eq("user_id", user.id)
        .eq("target_type", "project");

      const savedIds = (bookmarkedRows ?? []).map((b) => b.target_id);

      if (savedIds.length > 0) {
        const { data: projectsData } = await supabase
          .from("projects")
          .select("*")
          .in("id", savedIds)
          .order("created_at", { ascending: false });

        savedProjects = projectsData ?? [];
      }
    }

    return (
      <div className="flex flex-col gap-8 px-4 py-8 md:px-8 max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1">
            <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight text-ink">
              Make something together.
            </h1>
            <p className="text-[13px] sm:text-[14px] text-muted">
              Find your next collaboration, or bring the right people into yours.
            </p>
          </div>

          <Button asChild variant="default" className="h-9 px-4 text-[12px] shrink-0 self-start sm:self-auto">
            <Link href="/projects/new">
              <Plus className="size-3.5 mr-1" aria-hidden="true" />
              Create a project
            </Link>
          </Button>
        </div>

        {/* Tabs */}
        <ProjectTabs activeTab="saved" />

        {/* Saved Content */}
        {!user ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-card border border-line bg-card p-12 text-center text-ink">
            <Bookmark className="size-8 text-muted" aria-hidden="true" />
            <h2 className="text-[16px] font-semibold">Sign in to view saved projects</h2>
            <p className="text-[13px] text-muted max-w-sm">
              Keep track of productions, open crew roles, and creative collaborations by bookmarking them.
            </p>
            <Button asChild variant="default" size="sm" className="mt-2 text-[12px]">
              <Link href="/login">Sign in to Crewline</Link>
            </Button>
          </div>
        ) : savedProjects.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-card border border-line bg-card p-12 text-center text-ink">
            <Bookmark className="size-8 text-muted" aria-hidden="true" />
            <h2 className="text-[16px] font-semibold">No saved projects yet</h2>
            <p className="text-[13px] text-muted max-w-sm">
              Explore open collaborations on the Discover tab and save projects you would like to follow or join.
            </p>
            <Button asChild variant="secondary" size="sm" className="mt-2 text-[12px]">
              <Link href="/projects">Discover projects</Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {savedProjects.map((p) => (
              <ProjectCard
                key={p.id}
                project={{
                  id: p.id,
                  title: p.title,
                  type: p.type,
                  summary: p.summary,
                  coverUrl: p.cover_url,
                  city: p.city,
                  state: p.state,
                  location: formatLocation(p.city, p.state),
                  compensation: p.compensation,
                  startDate: p.start_date,
                  status: p.status,
                  commitments: p.commitments ?? [],
                  ownerId: p.owner_id,
                }}
                isOwner={Boolean(user && p.owner_id === user.id)}
                isSignedIn={Boolean(user)}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // -------------------------------------------------------------
  // TAB: DISCOVER PROJECTS (DEFAULT)
  // -------------------------------------------------------------
  const { data: rawProjects } = await supabase
    .from("projects")
    .select("*")
    .eq("is_published", true)
    .eq("status", "recruiting")
    .order("created_at", { ascending: false });

  let allProjects = rawProjects ?? [];

  // Fallback in development mode if DB is empty
  if (allProjects.length === 0 && process.env.NODE_ENV === "development") {
    allProjects = [
      {
        id: "00000000-0000-4000-8000-000000000030",
        owner_id: "00000000-0000-4000-8000-000000000010",
        organization_id: null,
        title: "Stories from the coast",
        type: "short",
        summary:
          "A tender portrait of a fishing village finding its voice. Join a cross-disciplinary crew making cinema with care.",
        cover_url: "/images/coast-cover.jpg",
        city: "Kochi",
        state: "Kerala",
        language: "ml",
        status: "recruiting",
        compensation: "paid",
        start_date: "2027-01-06",
        end_date: null,
        release_year: null,
        commitments: ["fair_pay", "safe_sets", "inclusive_crews", "credit_for_all"],
        is_published: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ];
  }

  // Select featured project (prefer "Stories from the coast", otherwise first project)
  const featuredProject =
    allProjects.find((p) => p.title.toLowerCase().includes("stories from the coast")) ||
    allProjects[0] ||
    null;

  const otherProjects = featuredProject
    ? allProjects.filter((p) => p.id !== featuredProject.id)
    : [];

  // Load crew and positions for the featured project
  let confirmedPositions: Array<{
    positionId: string;
    departmentId: number;
    departmentName: string;
    title: string;
    profile: {
      name: string;
      username?: string;
      avatar?: string | null;
    };
  }> = [];

  let openGroups: Array<{
    departmentId: number;
    departmentName: string;
    title: string;
    openCount: number;
    openPositionIds: string[];
  }> = [];

  let viewerAppliedPositionIds: string[] = [];

  if (featuredProject) {
    const { data: rawPositions } = await supabase
      .from("project_positions")
      .select(`
        id,
        department_id,
        title,
        status,
        profile_id,
        description,
        pay_note,
        departments ( id, name, slug ),
        profiles ( id, full_name, username, avatar_url )
      `)
      .eq("project_id", featuredProject.id);

    const positionsList = rawPositions ?? [];

    // Development fallback positions if DB returns empty
    if (positionsList.length === 0 && process.env.NODE_ENV === "development") {
      confirmedPositions = [
        {
          positionId: "p-conf-1",
          departmentId: 2,
          departmentName: "Direction",
          title: "Director",
          profile: {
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
            name: "Aditi Rao",
            username: "aditi",
            avatar: "/images/aditi.jpg",
          },
        },
      ];

      openGroups = [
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
      ];
    } else {
      // 1. Confirmed positions: individual rows, never grouped
      confirmedPositions = positionsList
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
              name: prof?.full_name ?? "Confirmed Member",
              username: prof?.username ?? undefined,
              avatar: prof?.avatar_url ?? null,
            },
          };
        });

      // 2. Open positions: grouped by BOTH department_id AND trimmed title
      const openRows = positionsList.filter((p) => p.status === "open");
      const groupMap = new Map<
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

        const existing = groupMap.get(groupKey);
        if (existing) {
          existing.openPositionIds.push(p.id);
        } else {
          groupMap.set(groupKey, {
            departmentId: p.department_id,
            departmentName: deptName,
            title: trimmedTitle,
            openPositionIds: [p.id],
          });
        }
      }

      openGroups = Array.from(groupMap.values())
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

      // 3. Check viewer applied positions if authenticated
      if (user && positionsList.length > 0) {
        const allPosIds = positionsList.map((p) => p.id);
        const { data: viewerApps } = await supabase
          .from("position_applications")
          .select("position_id")
          .eq("applicant_id", user.id)
          .in("position_id", allPosIds);

        viewerAppliedPositionIds = (viewerApps ?? []).map((a) => a.position_id);
      }
    }
  }

  const isFeaturedOwner = Boolean(user && featuredProject && featuredProject.owner_id === user.id);

  return (
    <div className="flex flex-col gap-8 px-4 py-8 md:px-8 max-w-6xl mx-auto">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight text-ink">
            Make something together.
          </h1>
          <p className="text-[13px] sm:text-[14px] text-muted">
            Find your next collaboration, or bring the right people into yours.
          </p>
        </div>

        <Button asChild variant="default" className="h-9 px-4 text-[12px] shrink-0 self-start sm:self-auto">
          <Link href="/projects/new">
            <Plus className="size-3.5 mr-1" aria-hidden="true" />
            Create a project
          </Link>
        </Button>
      </div>

      {/* Underline Tabs */}
      <ProjectTabs activeTab="discover" />

      {/* If no projects exist */}
      {!featuredProject ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-card border border-line bg-card p-12 text-center text-ink">
          <FolderKanban className="size-8 text-muted" aria-hidden="true" />
          <h2 className="text-[16px] font-semibold">No active collaborations right now</h2>
          <p className="text-[13px] text-muted max-w-sm">
            Be the first to assemble a production crew and invite talented collaborators.
          </p>
          <Button asChild variant="default" size="sm" className="mt-2 text-[12px]">
            <Link href="/projects/new">+ Create a project</Link>
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-10">
          {/* Featured Project */}
          <section aria-labelledby="featured-project-heading" className="flex flex-col gap-4">
            <h2 id="featured-project-heading" className="sr-only">
              Featured collaboration
            </h2>
            <ProjectCard
              featured
              project={{
                id: featuredProject.id,
                title: featuredProject.title,
                type: featuredProject.type,
                summary: featuredProject.summary,
                coverUrl: featuredProject.cover_url,
                city: featuredProject.city,
                state: featuredProject.state,
                location: formatLocation(featuredProject.city, featuredProject.state),
                compensation: featuredProject.compensation,
                startDate: featuredProject.start_date,
                status: featuredProject.status,
                commitments: featuredProject.commitments ?? [],
                ownerId: featuredProject.owner_id,
                openPositionsCount: openGroups.reduce((acc, g) => acc + g.openCount, 0),
              }}
              isOwner={isFeaturedOwner}
              isSignedIn={Boolean(user)}
            />
          </section>

          {/* Crew Grid */}
          <section aria-labelledby="crew-grid-heading" className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 id="crew-grid-heading" className="text-[20px] font-semibold tracking-tight text-ink">
                The crew is taking shape
              </h2>
              <p className="text-[13px] text-muted">
                Every department brings a different kind of magic.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {/* Confirmed positions */}
              {confirmedPositions.map((pos) => (
                <PositionCard
                  key={pos.positionId}
                  kind="confirmed"
                  positionId={pos.positionId}
                  departmentName={pos.departmentName}
                  title={pos.title}
                  profile={pos.profile}
                />
              ))}

              {/* Open position groups */}
              {openGroups.map((group) => (
                <PositionCard
                  key={`${group.departmentId}-${group.title}`}
                  kind="open"
                  departmentName={group.departmentName}
                  title={group.title}
                  openCount={group.openCount}
                  openPositionIds={group.openPositionIds}
                  viewerAppliedPositionIds={viewerAppliedPositionIds}
                  isOwner={isFeaturedOwner}
                  isSignedIn={Boolean(user)}
                />
              ))}
            </div>
          </section>

          {/* Values Strip */}
          <section aria-labelledby="values-heading" className="flex flex-col gap-3 rounded-card border border-line bg-card p-5 text-ink">
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                OUR CORE VALUES
              </span>
              <h3 id="values-heading" className="text-[15px] font-semibold text-ink">
                Built on trust, verified credits, and fair sets
              </h3>
              <p className="text-[12px] text-muted">
                Every production on CREWLINE commits to human-first filmmaking standards.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 pt-2">
              {Object.entries(COMMITMENT_LABELS).map(([key, label]) => (
                <div
                  key={key}
                  className="flex items-center gap-2 rounded-control bg-canvas p-3 border border-line/40"
                >
                  <Check className="size-4 shrink-0 text-ink" aria-hidden="true" />
                  <span className="text-[12px] font-medium text-ink">{label}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Other Open Collaborations if multiple recruiting projects exist */}
          {otherProjects.length > 0 && (
            <section aria-labelledby="other-projects-heading" className="flex flex-col gap-4 pt-4 border-t border-line">
              <div className="flex flex-col gap-1">
                <h2 id="other-projects-heading" className="text-[18px] font-semibold tracking-tight text-ink">
                  More open collaborations
                </h2>
                <p className="text-[13px] text-muted">
                  Discover other productions actively seeking department heads and crew.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {otherProjects.map((proj) => (
                  <ProjectCard
                    key={proj.id}
                    project={{
                      id: proj.id,
                      title: proj.title,
                      type: proj.type,
                      summary: proj.summary,
                      coverUrl: proj.cover_url,
                      city: proj.city,
                      state: proj.state,
                      location: formatLocation(proj.city, proj.state),
                      compensation: proj.compensation,
                      startDate: proj.start_date,
                      status: proj.status,
                      commitments: proj.commitments ?? [],
                      ownerId: proj.owner_id,
                    }}
                    isOwner={Boolean(user && proj.owner_id === user.id)}
                    isSignedIn={Boolean(user)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
