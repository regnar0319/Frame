import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, Play } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import ProfileHeader from "@/components/features/ProfileHeader";
import ProfileTabs from "@/components/features/ProfileTabs";
import { createClient } from "@/lib/supabase/server";
import {
  getCurrentUser,
  getProfileByUsername,
  type Row,
} from "@/lib/queries";

type PageProps = {
  params: Promise<{ username: string }>;
};

type PortfolioItem = {
  title: string;
  label: string | null;
  media: { thumbnail_url: string | null } | null;
};

type SelectedCredit = {
  role_title: string;
  year: number | null;
  project: {
    title: string;
    type: Row<"projects">["type"];
    release_year: number | null;
  } | null;
};

const languageNames: Record<string, string> = {
  hi: "Hindi",
  en: "English",
  mr: "Marathi",
  ta: "Tamil",
  te: "Telugu",
  ml: "Malayalam",
  kn: "Kannada",
  bn: "Bengali",
};

function formatProjectType(type: string | null): string | null {
  if (!type) {
    return null;
  }

  return type
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function formatCreditProjectType(type: string | null): string | null {
  if (!type) {
    return null;
  }

  const words = type.replace(/_/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function getCreditStatusLabel(
  status: Row<"project_credits">["status"],
): string | null {
  switch (status) {
    case "pending":
      return "Pending";
    case "verified":
      return "Verified";
    case "disputed":
      return "Disputed";
    default:
      return null;
  }
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "?";
  }

  const firstInitial = parts[0]?.charAt(0) ?? "";
  const lastInitial = parts.length > 1
    ? parts[parts.length - 1]?.charAt(0) ?? ""
    : "";
  return `${firstInitial}${lastInitial}`.toUpperCase();
}

export default async function ProfilePage({ params }: PageProps) {
  const { username } = await params;
  const db = await createClient();
  const [user, profile] = await Promise.all([
    getCurrentUser(db),
    getProfileByUsername(db, username),
  ]);

  if (!profile) {
    notFound();
  }

  const now = new Date().toISOString();
  const [
    { data: spotlightData, error: spotlightError },
    { data: portfolioData, error: portfolioError },
    { data: creditData, error: creditError },
    { data: tagData, error: tagError },
    { data: profileCreditsData, error: profileCreditsError },
    { data: recommendationsData, error: recommendationsError },
    { count: verifiedCreditsCount },
  ] = await Promise.all([
    db
      .from("spotlights")
      .select("department:departments(name)")
      .eq("profile_id", profile.id)
      .lte("starts_at", now)
      .gte("ends_at", now),
    db
      .from("portfolio_items")
      .select(
        "title,label,is_featured,created_at,media:media_assets(thumbnail_url)",
      )
      .eq("profile_id", profile.id)
      .order("is_featured", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle(),
    db
      .from("project_credits")
      .select(
        "role_title,year,created_at,project:projects(title,type,release_year)",
      )
      .eq("profile_id", profile.id)
      .eq("status", "verified")
      .order("created_at", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle(),
    db
      .from("profile_tags")
      .select("tag,kind,position")
      .eq("profile_id", profile.id)
      .order("position", { ascending: true, nullsFirst: false }),
    db
      .from("project_credits")
      .select(
        "id,role_title,year,status,created_at,project:projects!project_credits_project_id_fkey(title,type,release_year)",
      )
      .eq("profile_id", profile.id)
      .order("year", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false, nullsFirst: false }),
    db
      .from("recommendations")
      .select(
        "id,body,relationship,created_at,author:profiles!recommendations_author_id_fkey(full_name,headline,primary_role,avatar_url,username)",
      )
      .eq("recipient_id", profile.id)
      .eq("status", "visible")
      .order("created_at", { ascending: false, nullsFirst: false })
      .limit(20),
    (async () => {
      try {
        const { count, error } = await db
          .from("project_credits")
          .select("*", { count: "exact", head: true })
          .eq("profile_id", profile.id)
          .eq("status", "verified");
        return { count: error ? 0 : (count ?? 0) };
      } catch {
        return { count: 0 };
      }
    })(),
  ]);

  const featuredDepartment = spotlightError
    ? null
    : Array.from(
        new Set(
          (spotlightData ?? [])
            .map((spotlight) => spotlight.department?.name)
            .filter((name): name is string => Boolean(name)),
        ),
      ).join(", ") || null;
  const portfolioItem: PortfolioItem | null = portfolioError
    ? null
    : portfolioData;
  const selectedCredit: SelectedCredit | null = creditError
    ? null
    : creditData;
  const tags = tagError
    ? []
    : (tagData ?? []).map(({ tag }) => tag.trim()).filter(Boolean);
  const profileCredits = profileCreditsError
    ? []
    : [...(profileCreditsData ?? [])].sort((left, right) => {
        const leftYear =
          left.year ?? left.project?.release_year ?? Number.NEGATIVE_INFINITY;
        const rightYear =
          right.year ?? right.project?.release_year ?? Number.NEGATIVE_INFINITY;

        if (leftYear !== rightYear) {
          return rightYear - leftYear;
        }

        const leftCreatedAt = left.created_at
          ? Date.parse(left.created_at)
          : 0;
        const rightCreatedAt = right.created_at
          ? Date.parse(right.created_at)
          : 0;
        return (
          (Number.isNaN(rightCreatedAt) ? 0 : rightCreatedAt) -
          (Number.isNaN(leftCreatedAt) ? 0 : leftCreatedAt)
        );
      });
  const recommendations = recommendationsError
    ? []
    : recommendationsData ?? [];
  const languages = (profile.languages ?? [])
    .map((code) => languageNames[code] ?? code)
    .filter(Boolean);
  const bio = profile.bio?.trim() || null;
  const tagsByKind = new Map<string, string[]>();
  if (!tagError) {
    for (const { tag, kind } of tagData ?? []) {
      const trimmedTag = tag.trim();
      if (trimmedTag) {
        const group = tagsByKind.get(kind) ?? [];
        group.push(trimmedTag);
        tagsByKind.set(kind, group);
      }
    }
  }
  const tagGroups = Array.from(tagsByKind, ([kind, groupTags]) => ({
    kind,
    tags: groupTags,
  }));
  const isAboutEmpty =
    !bio &&
    languages.length === 0 &&
    profile.years_experience === null &&
    tagGroups.length === 0;
  const showreelImage = portfolioItem?.media?.thumbnail_url?.trim() || null;
  const showreelLabel = portfolioItem
    ? [
        portfolioItem.title.toUpperCase(),
        portfolioItem.label?.trim().toUpperCase(),
      ]
        .filter(Boolean)
        .join(" / ")
    : null;
  const creditYear =
    selectedCredit?.year ?? selectedCredit?.project?.release_year ?? null;
  const creditDetails = selectedCredit
    ? [
        selectedCredit.project?.title,
        selectedCredit.role_title,
        formatProjectType(selectedCredit.project?.type ?? null),
        creditYear === null ? null : String(creditYear),
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <main className="min-h-screen bg-canvas px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-6xl space-y-6">
        <ProfileHeader
          featuredDepartment={featuredDepartment}
          isOwner={user?.id === profile.id}
          profile={profile}
          verifiedCreditsCount={verifiedCreditsCount}
        />

        <ProfileTabs
          credits={
            <div className="rounded-card border border-line bg-card p-6">
              <h2 className="text-title font-semibold text-ink">
                Project credits
              </h2>
              {profileCredits.length > 0 ? (
                <div className="mt-4 divide-y divide-line border-t border-line">
                  {profileCredits.map((credit) => {
                    const creditYear =
                      credit.year ?? credit.project?.release_year ?? null;
                    const details = [
                      credit.role_title,
                      formatCreditProjectType(credit.project?.type ?? null),
                      creditYear === null ? null : String(creditYear),
                    ]
                      .filter(Boolean)
                      .join(" · ");

                    return (
                      <div className="py-4" key={credit.id}>
                        <div className="flex flex-wrap items-center gap-2">
                          {credit.project?.title && (
                            <h3 className="text-body font-semibold text-ink">
                              {credit.project.title}
                            </h3>
                          )}
                          {credit.status === "verified" && (
                            <BadgeCheck
                              aria-label="Verified"
                              className="size-4 text-ink"
                              role="img"
                            />
                          )}
                          {credit.status && (
                            <span className="text-meta text-muted">
                              {getCreditStatusLabel(credit.status)}
                            </span>
                          )}
                        </div>
                        {details && (
                          <p className="mt-1 text-meta text-muted">
                            {details}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-4 text-body text-muted">
                  No project credits yet.
                </p>
              )}
            </div>
          }
          recommendations={
            <div className="rounded-card border border-line bg-card p-6">
              <h2 className="text-title font-semibold text-ink">
                Recommendations
              </h2>
              {recommendations.length > 0 ? (
                <div className="mt-4 divide-y divide-line border-t border-line">
                  {recommendations.map((recommendation) => {
                    const author = recommendation.author;
                    const authorRole =
                      author?.headline?.trim() ||
                      author?.primary_role?.trim() ||
                      null;
                    const relationship =
                      recommendation.relationship?.trim() || null;

                    return (
                      <article className="py-5" key={recommendation.id}>
                        {author && (
                          <Link
                            className="inline-flex items-center gap-3 rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                            href={`/${author.username}`}
                          >
                            <Avatar
                              aria-label={`${author.full_name} profile photo`}
                              className="size-10"
                            >
                              <AvatarImage
                                alt={`${author.full_name} profile photo`}
                                src={author.avatar_url ?? undefined}
                              />
                              <AvatarFallback>
                                {getInitials(author.full_name)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="flex flex-col">
                              <span className="text-body font-semibold text-ink">
                                {author.full_name}
                              </span>
                              {authorRole && (
                                <span className="text-meta text-muted">
                                  {authorRole}
                                </span>
                              )}
                            </span>
                          </Link>
                        )}
                        {relationship && (
                          <p className="mt-3 text-meta text-muted">
                            {relationship}
                          </p>
                        )}
                        <p className="mt-3 text-body text-ink">
                          {recommendation.body}
                        </p>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-4 text-body text-muted">
                  No recommendations yet.
                </p>
              )}
            </div>
          }
          about={
            <div className="rounded-card border border-line bg-card p-6">
              <h2 className="text-title font-semibold text-ink">About</h2>
              {isAboutEmpty ? (
                <p className="mt-4 text-body text-muted">
                  Nothing to show yet.
                </p>
              ) : (
                <div className="mt-4 space-y-5">
                  {bio && <p className="text-body text-ink">{bio}</p>}
                  {languages.length > 0 && (
                    <div>
                      <h3 className="text-eyebrow font-medium uppercase text-muted">
                        Languages
                      </h3>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {languages.map((language, index) => (
                          <span
                            className="rounded-pill bg-pill px-2 py-1 text-meta text-ink"
                            key={`${language}-${index}`}
                          >
                            {language}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {profile.years_experience !== null && (
                    <div>
                      <h3 className="text-eyebrow font-medium uppercase text-muted">
                        Experience
                      </h3>
                      <p className="mt-2 text-body text-ink">
                        {profile.years_experience} years
                      </p>
                    </div>
                  )}
                  {tagGroups.map(({ kind, tags: groupTags }) => (
                    <div key={kind}>
                      <h3 className="text-eyebrow font-medium uppercase text-muted">
                        {kind.toUpperCase()}
                      </h3>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {groupTags.map((tag) => (
                          <span
                            className="rounded-pill bg-pill px-2 py-1 text-meta text-ink"
                            key={`${kind}-${tag}`}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          }
          portfolio={
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="space-y-4 lg:col-span-2">
                {portfolioItem && showreelImage && showreelLabel && (
                  <div className="relative aspect-video overflow-hidden rounded-card bg-pill">
                    <Image
                      alt={`${portfolioItem.title} showreel thumbnail`}
                      className="object-cover grayscale"
                      fill
                      sizes="(min-width: 1024px) 66vw, 100vw"
                      src={showreelImage}
                      unoptimized
                    />
                    <button
                      aria-label="Play showreel"
                      className="absolute left-1/2 top-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-pill bg-card text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                      type="button"
                    >
                      <Play aria-hidden="true" className="size-6 fill-ink" />
                    </button>
                    <div className="absolute inset-x-0 bottom-0 bg-ink/40 p-3 text-meta font-medium text-card">
                      {showreelLabel}
                    </div>
                  </div>
                )}

                {selectedCredit && creditDetails && (
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <p className="text-eyebrow uppercase text-muted">
                      Selected credit
                    </p>
                    <p className="text-meta text-ink">{creditDetails}</p>
                  </div>
                )}
              </div>

              <aside className="flex flex-col rounded-card border border-line bg-card p-6">
                <h2 className="text-title font-semibold text-ink">About</h2>
                {profile.bio && (
                  <p className="mt-3 text-body text-muted">{profile.bio}</p>
                )}
                {tags.length > 0 && (
                  <div className="mt-auto flex flex-wrap gap-2 pt-6">
                    {tags.map((tag) => (
                      <span
                        className="rounded-pill bg-pill px-2 py-1 text-meta text-ink"
                        key={tag}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                {!profile.bio && tags.length === 0 && (
                  <p className="mt-3 text-body text-muted">
                    No portfolio details yet.
                  </p>
                )}
              </aside>
            </div>
          }
        />
      </div>
    </main>
  );
}
