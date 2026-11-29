import Image from "next/image";
import { notFound } from "next/navigation";
import { Play } from "lucide-react";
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

function formatProjectType(type: string | null): string | null {
  if (!type) {
    return null;
  }

  return type
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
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
      .select("tag,position")
      .eq("profile_id", profile.id)
      .order("position", { ascending: true, nullsFirst: false }),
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
        />

        <ProfileTabs
          about={
            <div className="rounded-card border border-line bg-card p-6 text-body text-muted">
              Coming next.
            </div>
          }
          credits={
            <div className="rounded-card border border-line bg-card p-6 text-body text-muted">
              Coming next.
            </div>
          }
          recommendations={
            <div className="rounded-card border border-line bg-card p-6 text-body text-muted">
              Coming next.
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
