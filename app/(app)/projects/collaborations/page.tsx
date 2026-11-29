import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Plus,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  Users,
  Briefcase,
  Compass,
  LogIn,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ProjectTabs } from "@/components/features/ProjectTabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  PROJECT_TYPE_LABELS,
  PROJECT_STATUS_LABELS,
  COMPENSATION_LABELS,
  formatStartMonth,
} from "@/components/features/ProjectCard";
import { formatLocation } from "@/app/api/v1/projects/_lib/helpers";

interface CollaborationsPageProps {
  searchParams?: Promise<{ demo?: string }>;
}

const APPLICATION_STATUS_CONFIG: Record<
  string,
  { label: string; badgeClass: string }
> = {
  submitted: {
    label: "Submitted",
    badgeClass: "bg-pill text-ink border-line",
  },
  reviewing: {
    label: "Under review",
    badgeClass: "bg-pill text-ink border-line font-medium",
  },
  shortlisted: {
    label: "Shortlisted",
    badgeClass: "bg-ink text-canvas border-ink font-semibold",
  },
  interviewing: {
    label: "Interviewing",
    badgeClass: "bg-ink text-canvas border-ink font-semibold",
  },
  offered: {
    label: "Offered",
    badgeClass: "bg-ink text-canvas border-ink font-semibold",
  },
  rejected: {
    label: "Not selected",
    badgeClass: "bg-canvas text-muted border-line",
  },
  withdrawn: {
    label: "Withdrawn",
    badgeClass: "bg-canvas text-muted border-line",
  },
};

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "recently";
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

export default async function CollaborationsPage({ searchParams }: CollaborationsPageProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const isDemoRequested =
    process.env.NODE_ENV === "development" && resolvedParams.demo === "1";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // If unauthenticated and not forcing demo, show clean sign-in prompt
  if (!user && !isDemoRequested) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
        {/* Page Header */}
        <div className="mb-6 space-y-1">
          <h1 className="text-[28px] font-semibold tracking-tight text-ink sm:text-[32px]">
            My collaborations
          </h1>
          <p className="text-[14px] text-muted">
            Your projects, your crew, and the work you&apos;re part of.
          </p>
        </div>

        {/* Tabs */}
        <div className="mb-8">
          <ProjectTabs activeTab="collaborations" />
        </div>

        {/* Sign-in prompt card */}
        <div className="rounded-card border border-line bg-card p-10 text-center text-ink sm:p-14">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-pill text-ink">
            <LogIn className="size-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-[20px] font-semibold tracking-tight text-ink">
            Sign in to view your collaborations
          </h2>
          <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-muted">
            Keep track of the projects you&apos;ve initiated, crew roles you&apos;re confirmed
            for, and all position applications you&apos;ve submitted.
          </p>

          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/login?next=/projects/collaborations">
              <Button className="rounded-control bg-ink px-6 text-[13px] font-medium text-canvas hover:opacity-90 outline-none focus-visible:ring-1 focus-visible:ring-ink">
                Sign in to CREWLINE
              </Button>
            </Link>

            {process.env.NODE_ENV === "development" && (
              <Link
                href="/projects/collaborations?demo=1"
                className="text-[12.5px] font-medium text-muted hover:text-ink underline outline-none focus-visible:ring-1 focus-visible:ring-ink rounded-control px-2 py-1"
              >
                Preview with sample data (Dev demo)
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  // If in demo mode
  if (isDemoRequested && !user) {
    const demoCrewing = [
      {
        id: "00000000-0000-4000-8000-000000000030",
        title: "Stories from the coast",
        coverUrl: "/images/coast-cover.jpg",
        type: "short" as const,
        summary: "A tender portrait of a fishing village finding its voice.",
        location: "Kochi, Kerala",
        status: "recruiting" as const,
        compensation: "paid" as const,
        roleTitle: "Cinematographer",
        departmentName: "Cinematography",
      },
    ];

    const demoApplications = [
      {
        id: "app-demo-1",
        status: "submitted",
        createdAt: new Date().toISOString(),
        message: "Looking forward to collaborating on the sound recordist position.",
        positionTitle: "Sound recordist",
        departmentName: "Sound & music",
        project: {
          id: "00000000-0000-4000-8000-000000000030",
          title: "Stories from the coast",
          location: "Kochi, Kerala",
          status: "recruiting",
        },
      },
    ];

    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-6 space-y-1">
          <h1 className="text-[28px] font-semibold tracking-tight text-ink sm:text-[32px]">
            My collaborations
          </h1>
          <p className="text-[14px] text-muted">
            Your projects, your crew, and the work you&apos;re part of.
          </p>
        </div>

        <div className="mb-8">
          <ProjectTabs activeTab="collaborations" />
        </div>

        <div className="space-y-12">
          {/* Section 1: Owned */}
          <section className="space-y-4" aria-labelledby="owned-heading">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h2 id="owned-heading" className="text-[18px] font-semibold text-ink">
                  Projects you created
                </h2>
                <p className="text-[12.5px] text-muted">
                  Projects where you are the primary organizer.
                </p>
              </div>
              <Link href="/projects/new">
                <Button
                  size="sm"
                  className="rounded-control bg-ink text-[12px] font-medium text-canvas hover:opacity-90"
                >
                  <Plus className="mr-1.5 size-3.5" aria-hidden="true" />
                  New project
                </Button>
              </Link>
            </div>

            <div className="rounded-card border border-line bg-card p-6 text-center text-[13px] text-muted">
              You haven&apos;t created any projects yet.
            </div>
          </section>

          {/* Section 2: Crewing */}
          <section className="space-y-4" aria-labelledby="crewing-heading">
            <div className="border-b border-line pb-3">
              <h2 id="crewing-heading" className="text-[18px] font-semibold text-ink">
                Projects you&apos;re crewing on ({demoCrewing.length})
              </h2>
              <p className="text-[12.5px] text-muted">
                Productions where your position has been confirmed.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {demoCrewing.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-card border border-line bg-card p-4 text-ink"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                        {item.departmentName}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-pill bg-pill px-2.5 py-0.5 text-[11px] font-medium text-ink">
                        <CheckCircle2 className="size-3 text-ink" aria-hidden="true" />
                        Confirmed crew
                      </span>
                    </div>

                    <h3 className="text-[16px] font-semibold text-ink">
                      {item.title}
                    </h3>
                    <p className="text-[13px] font-medium text-muted">
                      Role: {item.roleTitle}
                    </p>
                    {item.location && (
                      <p className="text-[12px] text-muted">{item.location}</p>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-line">
                    <Link
                      href={`/projects/${item.id}`}
                      className="inline-flex items-center gap-1 text-[12.5px] font-medium text-ink hover:underline outline-none focus-visible:ring-1 focus-visible:ring-ink rounded-control"
                    >
                      View project details
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Section 3: Applications */}
          <section className="space-y-4" aria-labelledby="applications-heading">
            <div className="border-b border-line pb-3">
              <h2 id="applications-heading" className="text-[18px] font-semibold text-ink">
                Applications you&apos;ve submitted ({demoApplications.length})
              </h2>
              <p className="text-[12.5px] text-muted">
                Track the status of roles you have applied for.
              </p>
            </div>

            <div className="space-y-3">
              {demoApplications.map((app) => {
                const statusMeta =
                  APPLICATION_STATUS_CONFIG[app.status] ??
                  APPLICATION_STATUS_CONFIG.submitted;
                return (
                  <div
                    key={app.id}
                    className="flex flex-col gap-3 rounded-card border border-line bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                          {app.departmentName}
                        </span>
                        <span className="text-muted">·</span>
                        <span className="text-[13px] font-semibold text-ink">
                          {app.positionTitle}
                        </span>
                      </div>

                      <div className="text-[13.5px] text-ink font-medium">
                        {app.project.title}
                        {app.project.location ? ` (${app.project.location})` : ""}
                      </div>

                      {app.message && (
                        <p className="text-[12px] italic text-muted line-clamp-1">
                          &ldquo;{app.message}&rdquo;
                        </p>
                      )}

                      <p className="text-[11px] text-muted">
                        Submitted {formatDate(app.createdAt)}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 self-start sm:self-center">
                      <span
                        className={`inline-flex items-center rounded-pill border px-2.5 py-0.5 text-[11px] ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                      <Link
                        href={`/projects/${app.project.id}`}
                        className="text-[12.5px] font-medium text-muted hover:text-ink underline outline-none focus-visible:ring-1 focus-visible:ring-ink rounded-control"
                      >
                        Project
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // Authenticated user queries
  // 1. Owned projects
  const { data: ownedProjects } = await supabase
    .from("projects")
    .select("*")
    .eq("owner_id", user!.id)
    .order("created_at", { ascending: false });

  const ownedList = ownedProjects ?? [];
  const ownedIds = ownedList.map((p) => p.id);

  const openCountMap = new Map<string, number>();
  if (ownedIds.length > 0) {
    const { data: openPositions } = await supabase
      .from("project_positions")
      .select("project_id")
      .in("project_id", ownedIds)
      .eq("status", "open");

    for (const op of openPositions ?? []) {
      openCountMap.set(op.project_id, (openCountMap.get(op.project_id) ?? 0) + 1);
    }
  }

  // 2. Confirmed crewing roles
  const { data: confirmedPositions } = await supabase
    .from("project_positions")
    .select(`
      id,
      title,
      department_id,
      project_id,
      departments ( name ),
      projects (
        id,
        title,
        type,
        summary,
        cover_url,
        city,
        state,
        status,
        compensation,
        start_date
      )
    `)
    .eq("profile_id", user!.id)
    .eq("status", "confirmed");

  const crewingList = (confirmedPositions ?? [])
    .map((pos) => {
      const proj = Array.isArray(pos.projects) ? pos.projects[0] : pos.projects;
      const dept = Array.isArray(pos.departments) ? pos.departments[0] : pos.departments;
      if (!proj) return null;
      return {
        id: proj.id,
        title: proj.title,
        coverUrl: proj.cover_url,
        type: proj.type,
        summary: proj.summary,
        city: proj.city,
        state: proj.state,
        location: formatLocation(proj.city, proj.state),
        status: proj.status,
        compensation: proj.compensation,
        startDate: proj.start_date,
        roleTitle: pos.title,
        departmentName: dept?.name ?? "Department",
      };
    })
    .filter(Boolean);

  // 3. Submitted applications
  const { data: userApplications } = await supabase
    .from("position_applications")
    .select(`
      id,
      status,
      message,
      created_at,
      position_id,
      project_positions (
        id,
        title,
        department_id,
        departments ( name ),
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
    .eq("applicant_id", user!.id)
    .order("created_at", { ascending: false });

  const applicationsList = (userApplications ?? [])
    .map((app) => {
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

      if (!pos || !proj) return null;

      return {
        id: app.id,
        status: app.status,
        createdAt: app.created_at,
        message: app.message,
        positionId: pos.id,
        positionTitle: pos.title,
        departmentName: dept?.name ?? "Department",
        project: {
          id: proj.id,
          title: proj.title,
          coverUrl: proj.cover_url,
          location: formatLocation(proj.city, proj.state),
          status: proj.status,
        },
      };
    })
    .filter(Boolean);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      {/* Page Header */}
      <div className="mb-6 space-y-1">
        <h1 className="text-[28px] font-semibold tracking-tight text-ink sm:text-[32px]">
          My collaborations
        </h1>
        <p className="text-[14px] text-muted">
          Your projects, your crew, and the work you&apos;re part of.
        </p>
      </div>

      {/* Navigation Tabs */}
      <div className="mb-8">
        <ProjectTabs activeTab="collaborations" />
      </div>

      <div className="space-y-12">
        {/* Section 1: Projects I Created / Own */}
        <section className="space-y-4" aria-labelledby="owned-projects-heading">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div>
              <h2
                id="owned-projects-heading"
                className="text-[18px] font-semibold text-ink"
              >
                Projects you created ({ownedList.length})
              </h2>
              <p className="text-[12.5px] text-muted">
                Manage your productions and recruit verified film professionals.
              </p>
            </div>
            <Link href="/projects/new">
              <Button
                size="sm"
                className="rounded-control bg-ink text-[12px] font-medium text-canvas hover:opacity-90 outline-none focus-visible:ring-1 focus-visible:ring-ink"
              >
                <Plus className="mr-1.5 size-3.5" aria-hidden="true" />
                New project
              </Button>
            </Link>
          </div>

          {ownedList.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {ownedList.map((project) => {
                const openCount = openCountMap.get(project.id) ?? 0;
                const loc = formatLocation(project.city, project.state);
                const statusLabel = project.status
                  ? PROJECT_STATUS_LABELS[project.status] ?? project.status
                  : "Recruiting";
                const typeLabel = project.type
                  ? PROJECT_TYPE_LABELS[project.type] ?? project.type
                  : "Project";

                return (
                  <div
                    key={project.id}
                    className="flex flex-col justify-between rounded-card border border-line bg-card p-5 text-ink"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                          {typeLabel}
                        </span>
                        <span className="rounded-pill bg-pill px-2.5 py-0.5 text-[11px] font-medium text-ink">
                          {statusLabel}
                        </span>
                      </div>

                      <h3 className="text-[17px] font-semibold text-ink">
                        {project.title}
                      </h3>

                      {project.summary && (
                        <p className="line-clamp-2 text-[13px] text-muted">
                          {project.summary}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted pt-1">
                        {loc && <span>{loc}</span>}
                        {openCount > 0 ? (
                          <span className="font-medium text-ink">
                            {openCount} open {openCount === 1 ? "role" : "roles"}
                          </span>
                        ) : (
                          <span>All roles filled</span>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 border-t border-line pt-3 flex items-center justify-between">
                      <Link
                        href={`/projects/${project.id}`}
                        className="inline-flex items-center gap-1 text-[13px] font-medium text-ink hover:underline outline-none focus-visible:ring-1 focus-visible:ring-ink rounded-control"
                      >
                        Manage project
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-card border border-line bg-card p-8 text-center text-ink">
              <Briefcase className="mx-auto size-8 text-muted" aria-hidden="true" />
              <h3 className="mt-3 text-[15px] font-semibold text-ink">
                You haven&apos;t created any projects yet
              </h3>
              <p className="mt-1 text-[13px] text-muted">
                Post a film or media project, specify the crew roles you need, and find
                collaborators.
              </p>
              <div className="mt-4">
                <Link href="/projects/new">
                  <Button
                    size="sm"
                    className="rounded-control bg-ink text-[12px] font-medium text-canvas hover:opacity-90"
                  >
                    <Plus className="mr-1.5 size-3.5" aria-hidden="true" />
                    Start your first project
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </section>

        {/* Section 2: Projects Where I am Confirmed Crew */}
        <section className="space-y-4" aria-labelledby="crewing-projects-heading">
          <div className="border-b border-line pb-3">
            <h2
              id="crewing-projects-heading"
              className="text-[18px] font-semibold text-ink"
            >
              Projects you&apos;re crewing on ({crewingList.length})
            </h2>
            <p className="text-[12.5px] text-muted">
              Productions where your position has been officially confirmed.
            </p>
          </div>

          {crewingList.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {crewingList.map((item) => (
                <div
                  key={item!.id}
                  className="flex flex-col justify-between rounded-card border border-line bg-card p-5 text-ink"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                        {item!.departmentName}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-pill bg-pill px-2.5 py-0.5 text-[11px] font-medium text-ink">
                        <CheckCircle2 className="size-3 text-ink" aria-hidden="true" />
                        Confirmed
                      </span>
                    </div>

                    <h3 className="text-[17px] font-semibold text-ink">
                      {item!.title}
                    </h3>

                    <p className="text-[13.5px] font-medium text-ink">
                      Role: {item!.roleTitle}
                    </p>

                    {item!.summary && (
                      <p className="line-clamp-2 text-[12.5px] text-muted">
                        {item!.summary}
                      </p>
                    )}

                    {item!.location && (
                      <p className="text-[12px] text-muted">{item!.location}</p>
                    )}
                  </div>

                  <div className="mt-5 border-t border-line pt-3">
                    <Link
                      href={`/projects/${item!.id}`}
                      className="inline-flex items-center gap-1 text-[13px] font-medium text-ink hover:underline outline-none focus-visible:ring-1 focus-visible:ring-ink rounded-control"
                    >
                      View project
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-card border border-line bg-card p-8 text-center text-ink">
              <Users className="mx-auto size-8 text-muted" aria-hidden="true" />
              <h3 className="mt-3 text-[15px] font-semibold text-ink">
                No confirmed crew roles yet
              </h3>
              <p className="mt-1 text-[13px] text-muted">
                When a project organizer confirms you for an open role, it will appear here.
              </p>
              <div className="mt-4">
                <Link href="/projects">
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-control border-line text-[12px] font-medium text-ink hover:bg-pill"
                  >
                    <Compass className="mr-1.5 size-3.5" aria-hidden="true" />
                    Discover open roles
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </section>

        {/* Section 3: Applications Submitted */}
        <section className="space-y-4" aria-labelledby="submitted-apps-heading">
          <div className="border-b border-line pb-3">
            <h2
              id="submitted-apps-heading"
              className="text-[18px] font-semibold text-ink"
            >
              Applications you&apos;ve submitted ({applicationsList.length})
            </h2>
            <p className="text-[12.5px] text-muted">
              Track the progress and review status of roles you applied for.
            </p>
          </div>

          {applicationsList.length > 0 ? (
            <div className="space-y-3">
              {applicationsList.map((app) => {
                const appStatus = app!.status ?? "submitted";
                const statusMeta =
                  APPLICATION_STATUS_CONFIG[appStatus] ??
                  APPLICATION_STATUS_CONFIG.submitted;
                return (
                  <div
                    key={app!.id}
                    className="flex flex-col gap-3 rounded-card border border-line bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                          {app!.departmentName}
                        </span>
                        <span className="text-muted">·</span>
                        <span className="text-[13.5px] font-semibold text-ink">
                          {app!.positionTitle}
                        </span>
                      </div>

                      <div className="text-[13.5px] font-medium text-ink">
                        {app!.project.title}
                        {app!.project.location ? ` (${app!.project.location})` : ""}
                      </div>

                      {app!.message && (
                        <p className="text-[12px] italic text-muted line-clamp-1">
                          &ldquo;{app!.message}&rdquo;
                        </p>
                      )}

                      <p className="text-[11px] text-muted">
                        Submitted on {formatDate(app!.createdAt)}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 self-start sm:self-center">
                      <span
                        className={`inline-flex items-center rounded-pill border px-2.5 py-0.5 text-[11px] ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                      <Link
                        href={`/projects/${app!.project.id}`}
                        className="text-[12.5px] font-medium text-muted hover:text-ink underline outline-none focus-visible:ring-1 focus-visible:ring-ink rounded-control"
                      >
                        Project
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-card border border-line bg-card p-8 text-center text-ink">
              <FileText className="mx-auto size-8 text-muted" aria-hidden="true" />
              <h3 className="mt-3 text-[15px] font-semibold text-ink">
                No applications submitted yet
              </h3>
              <p className="mt-1 text-[13px] text-muted">
                Explore the discover feed to find projects matching your craft and
                apply.
              </p>
              <div className="mt-4">
                <Link href="/projects">
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-control border-line text-[12px] font-medium text-ink hover:bg-pill"
                  >
                    <Compass className="mr-1.5 size-3.5" aria-hidden="true" />
                    Browse projects
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
