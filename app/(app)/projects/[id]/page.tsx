import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Calendar,
  MapPin,
  Sparkles,
  Users,
  Award,
  Layers,
  Check,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  ProjectCard,
  type ProjectCardData,
  COMMITMENT_LABELS,
  PROJECT_TYPE_LABELS,
  COMPENSATION_LABELS,
  PROJECT_STATUS_LABELS,
  formatStartMonth,
} from "@/components/features/ProjectCard";
import { PositionCard } from "@/components/features/PositionCard";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { formatLocation, uuidSchema } from "@/app/api/v1/projects/_lib/helpers";

interface ProjectDetailPageProps {
  params: Promise<{ id: string }>;
}

function getInitials(name: string): string {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default async function ProjectDetailPage({ params }: ProjectDetailPageProps) {
  const { id } = await params;

  const parsed = uuidSchema.safeParse(id);
  const isDemoUuid = id === "00000000-0000-4000-8000-000000000030";

  if (!parsed.success && !isDemoUuid) {
    notFound();
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // 1. Fetch project data
  const { data: projectRow, error: projectError } = await supabase
    .from("projects")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  // If not in database, check dev demo fallback
  if (!projectRow) {
    if (process.env.NODE_ENV === "development" && isDemoUuid) {
      const demoProject: ProjectCardData = {
        id,
        title: "Stories from the coast",
        type: "short",
        summary:
          "A tender portrait of a fishing village finding its voice. Join a cross-disciplinary crew making cinema with care.",
        coverUrl: "/images/coast-cover.jpg",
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

      const demoConfirmed = [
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
      ];

      const demoOpenGroups = [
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

      return (
        <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
          <div className="mb-6">
            <Link
              href="/projects"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink outline-none focus-visible:ring-1 focus-visible:ring-ink rounded-control"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back to projects
            </Link>
          </div>

          <div className="space-y-10">
            {/* Project Overview Card */}
            <ProjectCard
              project={demoProject}
              hideViewRoles={true}
              isOwner={false}
              showContact={true}
            />

            {/* Crew Section */}
            <section className="space-y-6" aria-labelledby="crew-heading">
              <div className="border-b border-line pb-4">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                  Collaborators & Open Roles
                </span>
                <h2
                  id="crew-heading"
                  className="mt-1 text-[22px] font-semibold tracking-tight text-ink sm:text-[24px]"
                >
                  The crew is taking shape
                </h2>
                <p className="mt-1 text-[13.5px] text-muted">
                  Every department brings a different kind of magic.
                </p>
              </div>

              {/* Confirmed Members Grid */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
                    Confirmed Crew ({demoConfirmed.length})
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {demoConfirmed.map((c) => (
                    <PositionCard
                      key={c.positionId}
                      kind="confirmed"
                      positionId={c.positionId}
                      departmentName={c.departmentName}
                      title={c.title}
                      profile={c.profile}
                    />
                  ))}
                </div>
              </div>

              {/* Open Roles Grid */}
              <div className="space-y-3 pt-4">
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
                    Open Roles ({demoOpenGroups.length})
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {demoOpenGroups.map((g) => (
                    <PositionCard
                      key={`${g.departmentId}-${g.title}`}
                      kind="open"
                      departmentName={g.departmentName}
                      title={g.title}
                      openCount={g.openCount}
                      openPositionIds={g.openPositionIds}
                      viewerAppliedPositionIds={[]}
                      isOwner={false}
                      isSignedIn={Boolean(user)}
                    />
                  ))}
                </div>
              </div>
            </section>

            {/* Verified Credits Section */}
            <section className="space-y-4" aria-labelledby="credits-heading">
              <div className="border-b border-line pb-4">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                  Production History
                </span>
                <h2
                  id="credits-heading"
                  className="mt-1 text-[18px] font-semibold tracking-tight text-ink"
                >
                  Verified project credits
                </h2>
                <p className="mt-0.5 text-[13px] text-muted">
                  Recognized industry contributions verified through CREWLINE.
                </p>
              </div>

              <div className="rounded-card border border-line bg-card p-6 text-center text-[13px] text-muted">
                No verified credits recorded for this project yet.
              </div>
            </section>
          </div>
        </div>
      );
    }

    notFound();
  }

  // 2. Fetch owner profile
  const { data: ownerProfile } = await supabase
    .from("profiles")
    .select("id, full_name, username, avatar_url")
    .eq("id", projectRow.owner_id)
    .maybeSingle();

  // 3. Batched query on project_positions with departments and profiles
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
      departments ( id, name, slug ),
      profiles ( id, full_name, username, avatar_url )
    `)
    .eq("project_id", id);

  const posList = positions ?? [];

  // Confirmed positions: individual entries, never grouped
  const confirmedPositions = posList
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
          username: prof?.username ?? undefined,
          avatar: prof?.avatar_url ?? null,
        },
      };
    });

  // Open positions: group by BOTH department_id AND trimmed title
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
      departments ( id, name ),
      profiles ( id, full_name, username, avatar_url )
    `)
    .eq("project_id", id)
    .eq("status", "verified");

  const verifiedCredits = (credits ?? []).map((c) => {
    const dept = Array.isArray(c.departments) ? c.departments[0] : c.departments;
    const prof = Array.isArray(c.profiles) ? c.profiles[0] : c.profiles;
    return {
      id: c.id,
      roleTitle: c.role_title,
      year: c.year,
      note: c.note,
      departmentName: dept?.name ?? null,
      profile: {
        id: prof?.id ?? "",
        name: prof?.full_name ?? "Credited Member",
        username: prof?.username ?? undefined,
        avatarUrl: prof?.avatar_url ?? null,
      },
    };
  });

  const isOwner = Boolean(user && user.id === projectRow.owner_id);

  const projectCardData: ProjectCardData = {
    id: projectRow.id,
    title: projectRow.title,
    type: projectRow.type,
    summary: projectRow.summary,
    coverUrl: projectRow.cover_url,
    city: projectRow.city,
    state: projectRow.state,
    location: formatLocation(projectRow.city, projectRow.state),
    compensation: projectRow.compensation,
    startDate: projectRow.start_date,
    status: projectRow.status,
    commitments: projectRow.commitments,
    owner: ownerProfile
      ? {
          id: ownerProfile.id,
          name: ownerProfile.full_name,
          username: ownerProfile.username,
          avatarUrl: ownerProfile.avatar_url,
        }
      : null,
    openPositionsCount: openRows.length,
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      {/* Back navigation & Owner status banner */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink outline-none focus-visible:ring-1 focus-visible:ring-ink rounded-control"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to projects
        </Link>

        {isOwner && (
          <div className="inline-flex items-center gap-2 rounded-pill border border-line bg-card px-3 py-1 text-[12px] font-medium text-ink">
            <span className="size-2 rounded-full bg-ink" aria-hidden="true" />
            <span>You own and manage this project</span>
          </div>
        )}
      </div>

      <div className="space-y-10">
        {/* Project Overview Card */}
        <ProjectCard
          project={projectCardData}
          hideViewRoles={true}
          isOwner={isOwner}
          showContact={!isOwner}
        />

        {/* Crew Section */}
        <section className="space-y-6" aria-labelledby="crew-heading">
          <div className="border-b border-line pb-4">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
              Collaborators & Open Roles
            </span>
            <h2
              id="crew-heading"
              className="mt-1 text-[22px] font-semibold tracking-tight text-ink sm:text-[24px]"
            >
              The crew is taking shape
            </h2>
            <p className="mt-1 text-[13.5px] text-muted">
              Every department brings a different kind of magic.
            </p>
          </div>

          {/* Confirmed Members Grid */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
                Confirmed Crew ({confirmedPositions.length})
              </span>
            </div>

            {confirmedPositions.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {confirmedPositions.map((c) => (
                  <PositionCard
                    key={c.positionId}
                    kind="confirmed"
                    positionId={c.positionId}
                    departmentName={c.departmentName}
                    title={c.title}
                    profile={c.profile}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-card border border-line bg-card/60 p-4 text-[13px] text-muted">
                No confirmed crew positions yet.
              </div>
            )}
          </div>

          {/* Open Roles Grid */}
          <div className="space-y-3 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
                Open Roles ({openGroups.length})
              </span>
            </div>

            {openGroups.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {openGroups.map((g) => (
                  <PositionCard
                    key={`${g.departmentId}-${g.title}`}
                    kind="open"
                    departmentName={g.departmentName}
                    title={g.title}
                    openCount={g.openCount}
                    openPositionIds={g.openPositionIds}
                    viewerAppliedPositionIds={viewerAppliedPositionIds}
                    isOwner={isOwner}
                    isSignedIn={Boolean(user)}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-card border border-line bg-card/60 p-4 text-[13px] text-muted">
                All roles for this project are currently filled.
              </div>
            )}
          </div>
        </section>

        {/* Verified Credits Section */}
        <section className="space-y-4" aria-labelledby="credits-heading">
          <div className="border-b border-line pb-4">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
              Production History
            </span>
            <h2
              id="credits-heading"
              className="mt-1 text-[18px] font-semibold tracking-tight text-ink"
            >
              Verified project credits
            </h2>
            <p className="mt-0.5 text-[13px] text-muted">
              Recognized industry contributions verified through CREWLINE.
            </p>
          </div>

          {verifiedCredits.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {verifiedCredits.map((credit) => (
                <div
                  key={credit.id}
                  className="flex items-center gap-3 rounded-card border border-line bg-card p-3.5 text-ink"
                >
                  <Avatar className="size-9 shrink-0">
                    {credit.profile.avatarUrl && (
                      <AvatarImage
                        src={credit.profile.avatarUrl}
                        alt={credit.profile.name}
                      />
                    )}
                    <AvatarFallback className="text-[11px] font-medium bg-pill">
                      {getInitials(credit.profile.name)}
                    </AvatarFallback>
                  </Avatar>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[13px] font-medium text-ink">
                        {credit.profile.name}
                      </span>
                      <CheckCircle2
                        className="size-3.5 shrink-0 text-ink"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="truncate text-[12px] text-muted">
                      {credit.roleTitle}
                      {credit.departmentName ? ` · ${credit.departmentName}` : ""}
                      {credit.year ? ` (${credit.year})` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-card border border-line bg-card p-6 text-center text-[13px] text-muted">
              No verified credits recorded for this project yet.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
