import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConnectButton, FeedList, type FeedTab } from "@/components/features/FeedComposer";
import type { FeedDepartment, FeedPost } from "@/components/features/PostCard";
import { cn } from "@/lib/utils";
import type { Database } from "@/types/database";

type RawPost = Database["public"]["Tables"]["posts"]["Row"];

const FEED_PAGE_SIZE = 20;

const FEED_TABS: Array<{ id: FeedTab; label: string }> = [
  { id: "foryou", label: "For you" },
  { id: "following", label: "Following" },
  { id: "departments", label: "From your departments" },
];

const EMPTY_MESSAGES: Record<FeedTab, string> = {
  foryou: "No posts yet. Be the first to share a frame, wrap note, or behind-the-scenes update.",
  following: "Follow a few professionals to see their work here.",
  departments: "No posts from your departments yet. Share work from your craft to inspire collaborators.",
};

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

// Development preview fallback data matching Figma Screen "03 · Home feed"
const DEMO_POSTS: Record<FeedTab, FeedPost[]> = {
  foryou: [
    {
      id: "00000000-0000-4000-8000-000000000001",
      author_id: "00000000-0000-4000-8000-000000000010",
      kind: "video",
      body: "Three nights. One incredible crew. A few frames from our latest independent feature, The Last Local. Every department made this possible.",
      label: "BEHIND THE SCENES",
      department_id: 1,
      project_id: null,
      collective_id: null,
      visibility: "public",
      likes_count: 248,
      comments_count: 32,
      shares_count: 14,
      created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
      updated_at: new Date(Date.now() - 3600000 * 2).toISOString(),
      author: {
        id: "00000000-0000-4000-8000-000000000010",
        full_name: "Aditi Rao",
        username: "aditi",
        avatar_url: "/images/aditi.jpg",
        headline: "Cinematographer",
        primary_role: "Cinematographer",
        city: "Mumbai",
        is_verified: false,
      },
      department: {
        id: 1,
        name: "Cinematography",
        slug: "cinematography",
      },
      media: [
        {
          id: "m-001",
          kind: "video",
          storage_path: "/images/last-local.jpg",
          thumbnail_url: "/images/last-local.jpg",
          width: 1920,
          height: 1080,
          duration_seconds: 42,
          position: 0,
        },
      ],
      liked: false,
      saved: false,
      savedByDepartments: ["cinematographers", "editors", "lighting"],
    },
    {
      id: "00000000-0000-4000-8000-000000000002",
      author_id: "00000000-0000-4000-8000-000000000011",
      kind: "post",
      body: "A city has a rhythm before it has a score. Field notes from Kochi.",
      label: null,
      department_id: 4,
      project_id: null,
      collective_id: null,
      visibility: "public",
      likes_count: 52,
      comments_count: 6,
      shares_count: 4,
      created_at: new Date(Date.now() - 3600000 * 5).toISOString(),
      updated_at: new Date(Date.now() - 3600000 * 5).toISOString(),
      author: {
        id: "00000000-0000-4000-8000-000000000011",
        full_name: "Kabir Menon",
        username: "kabir",
        avatar_url: "/images/kabir.jpg",
        headline: "Sound designer",
        primary_role: "Sound designer",
        city: "Bengaluru",
        is_verified: false,
      },
      department: {
        id: 4,
        name: "Sound Design",
        slug: "sound-design",
      },
      media: [],
      liked: false,
      saved: false,
      savedByDepartments: [],
    },
  ],
  following: [],
  departments: [],
};

const DEMO_DEPARTMENTS: FeedDepartment[] = [
  { id: 1, name: "Cinematography", slug: "cinematography" },
  { id: 2, name: "Direction", slug: "direction" },
  { id: 3, name: "Editing & Post", slug: "editing-post" },
  { id: 4, name: "Sound Design", slug: "sound-design" },
  { id: 5, name: "Production Design", slug: "production-design" },
];

const DEMO_SUGGESTIONS = [
  {
    id: "00000000-0000-4000-8000-000000000012",
    full_name: "Meera Nair",
    username: "meera",
    avatar_url: "/images/meera.jpg",
    primary_role: "Production designer",
    city: "Kochi",
    is_verified: false,
  },
  {
    id: "00000000-0000-4000-8000-000000000011",
    full_name: "Kabir Menon",
    username: "kabir",
    avatar_url: "/images/kabir.jpg",
    primary_role: "Sound designer",
    city: "Bengaluru",
    is_verified: false,
  },
  {
    id: "00000000-0000-4000-8000-000000000013",
    full_name: "Rohan Roy",
    username: "rohan",
    avatar_url: "/images/rohan.jpg",
    primary_role: "Gaffer & Lighting",
    city: "Mumbai",
    is_verified: false,
  },
  {
    id: "00000000-0000-4000-8000-000000000014",
    full_name: "Sana Kapoor",
    username: "sana",
    avatar_url: "/images/sana.jpg",
    primary_role: "Costume designer",
    city: "Mumbai",
    is_verified: false,
  },
];

function FeedSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-card border border-line bg-card p-5 animate-pulse">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-pill bg-pill" />
          <div className="h-10 flex-1 rounded-control bg-pill" />
        </div>
      </div>
      {[1, 2].map((i) => (
        <div
          key={i}
          className="flex flex-col gap-4 rounded-card border border-line bg-card p-5 animate-pulse"
        >
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-pill bg-pill" />
            <div className="flex flex-1 flex-col gap-1.5">
              <div className="h-4 w-32 rounded bg-pill" />
              <div className="h-3 w-24 rounded bg-pill" />
            </div>
          </div>
          <div className="h-20 w-full rounded bg-pill" />
        </div>
      ))}
    </div>
  );
}

async function enrichFeedPosts(
  supabase: Awaited<ReturnType<typeof createClient>>,
  posts: RawPost[],
  viewerId: string,
): Promise<FeedPost[]> {
  if (posts.length === 0) return [];

  const postIds = posts.map((p) => p.id);
  const authorIds = Array.from(new Set(posts.map((p) => p.author_id)));
  const departmentIds = Array.from(
    new Set(posts.map((p) => p.department_id).filter((id): id is number => id !== null)),
  );

  const [
    authorsRes,
    mediaRes,
    departmentsRes,
    likesRes,
    bookmarksRes,
    savedByResults,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, username, avatar_url, headline, primary_role, city, is_verified")
      .in("id", authorIds),
    supabase
      .from("post_media")
      .select(
        "post_id, position, media_assets(id, kind, storage_path, thumbnail_url, width, height, duration_seconds)",
      )
      .in("post_id", postIds)
      .order("position", { ascending: true }),
    departmentIds.length > 0
      ? supabase.from("departments").select("id, name, slug").in("id", departmentIds)
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from("likes")
      .select("target_id")
      .eq("user_id", viewerId)
      .eq("target_type", "post")
      .in("target_id", postIds),
    supabase
      .from("bookmarks")
      .select("target_id")
      .eq("user_id", viewerId)
      .eq("target_type", "post")
      .in("target_id", postIds),
    Promise.all(
      postIds.map((postId) =>
        supabase.rpc("saved_by_departments", { p_post: postId }).then((res) => ({
          postId,
          departments: res.error ? [] : (res.data ?? []),
        })),
      ),
    ),
  ]);

  const authorMap = new Map((authorsRes.data ?? []).map((a) => [a.id, a]));
  const departmentMap = new Map((departmentsRes.data ?? []).map((d) => [d.id, d]));
  const likedSet = new Set((likesRes.data ?? []).map((l) => l.target_id));
  const savedSet = new Set((bookmarksRes.data ?? []).map((b) => b.target_id));
  const savedByMap = new Map(savedByResults.map((item) => [item.postId, item.departments]));

  const mediaMap = new Map<string, FeedPost["media"]>();
  for (const row of mediaRes.data ?? []) {
    const asset = row.media_assets;
    if (!asset) continue;
    const list = mediaMap.get(row.post_id) ?? [];
    list.push({
      id: asset.id,
      kind: asset.kind,
      storage_path: asset.storage_path,
      thumbnail_url: asset.thumbnail_url,
      width: asset.width,
      height: asset.height,
      duration_seconds: asset.duration_seconds,
      position: row.position ?? 0,
    });
    mediaMap.set(row.post_id, list);
  }

  return posts.map((post) => ({
    ...post,
    author: authorMap.get(post.author_id) ?? {
      id: post.author_id,
      full_name: "Crewline member",
      username: "member",
      avatar_url: null,
      headline: null,
      primary_role: null,
      city: null,
      is_verified: false,
    },
    department:
      post.department_id !== null ? (departmentMap.get(post.department_id) ?? null) : null,
    media: mediaMap.get(post.id) ?? [],
    liked: likedSet.has(post.id),
    saved: savedSet.has(post.id),
    savedByDepartments: savedByMap.get(post.id) ?? [],
  }));
}

async function FeedContent({
  tab,
  userId,
  userName,
  userAvatar,
}: {
  tab: FeedTab;
  userId?: string;
  userName: string;
  userAvatar: string | null;
}) {
  const supabase = await createClient();

  let initialPosts: FeedPost[] = [];
  let initialNextCursor: string | null = null;
  let departments: FeedDepartment[] = DEMO_DEPARTMENTS;

  if (userId) {
    const [feedRes, departmentsRes] = await Promise.all([
      supabase.rpc("get_feed", {
        p_tab: tab,
        p_limit: FEED_PAGE_SIZE + 1,
      }),
      supabase.from("departments").select("id, name, slug").order("id"),
    ]);

    const rawRows = feedRes.data ?? [];
    const hasMore = rawRows.length > FEED_PAGE_SIZE;
    const sliced = hasMore ? rawRows.slice(0, FEED_PAGE_SIZE) : rawRows;
    initialNextCursor = hasMore ? (sliced[sliced.length - 1]?.created_at ?? null) : null;
    initialPosts = await enrichFeedPosts(supabase, sliced, userId);

    if (departmentsRes.data && departmentsRes.data.length > 0) {
      departments = departmentsRes.data;
    }
  } else {
    // Development preview fallback
    initialPosts = DEMO_POSTS[tab] ?? [];
  }

  return (
    <FeedList
      tab={tab}
      emptyMessage={EMPTY_MESSAGES[tab]}
      viewer={{
        id: userId,
        full_name: userName,
        avatar_url: userAvatar,
      }}
      departments={departments}
      initialPosts={initialPosts}
      initialNextCursor={initialNextCursor}
    />
  );
}

export default async function HomePage(props: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const searchParams = await props.searchParams;
  const rawTab = searchParams.tab;
  const tab: FeedTab =
    rawTab === "following" || rawTab === "departments" ? rawTab : "foryou";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && process.env.NODE_ENV !== "development") {
    redirect("/login");
  }

  let profile = null;
  let completeness = 80;
  let nextActionLabel = "Add project credits →";
  let nextActionHref: string | null = null;
  let suggestions: Array<{
    id: string;
    full_name: string;
    username: string;
    avatar_url: string | null;
    primary_role: string | null;
    city: string | null;
    is_verified: boolean | null;
  }> = DEMO_SUGGESTIONS;

  if (user) {
    const [profileRes, connectionsRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, username, avatar_url, profile_completeness, project_credits_count")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("connections")
        .select("requester_id, addressee_id")
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
        .in("status", ["pending", "accepted"]),
    ]);

    profile = profileRes.data;
    completeness = Math.min(100, Math.max(0, profile?.profile_completeness ?? 80));
    nextActionHref = profile?.username ? `/${profile.username}` : null;
    nextActionLabel =
      (profile?.project_credits_count ?? 0) === 0
        ? "Add project credits →"
        : completeness < 100
          ? "Complete your portfolio →"
          : "Add project credits →";

    // Exclude the current user and any existing/pending connections from recommendations
    const excludedIds = new Set<string>([user.id]);
    for (const c of connectionsRes.data ?? []) {
      if (c.requester_id) excludedIds.add(c.requester_id);
      if (c.addressee_id) excludedIds.add(c.addressee_id);
    }

    const { data: suggestedData } = await supabase
      .from("profiles")
      .select("id, full_name, username, avatar_url, primary_role, city, is_verified")
      .not("id", "in", `(${Array.from(excludedIds).join(",")})`)
      .order("project_credits_count", { ascending: false })
      .limit(3);

    if (suggestedData && suggestedData.length > 0) {
      suggestions = suggestedData;
    }
  }

  const userId = user?.id;
  const userName = user ? (profile?.full_name ?? "Crewline Member") : "Aditi Rao";
  const userUsername = user ? (profile?.username ?? "") : "aditi";
  const userAvatar = user ? (profile?.avatar_url ?? null) : "/images/aditi.jpg";

  // Strictly exclude the current user from suggestions
  const displaySuggestions = suggestions
    .filter((person) => {
      if (userId && person.id === userId) return false;
      if (userUsername && person.username === userUsername) return false;
      return true;
    })
    .slice(0, 3);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-6">
      {/* HEADER ROW */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-semibold tracking-tight text-ink leading-tight">
            Your industry, in focus.
          </h1>
          <p className="text-[13px] text-muted">
            Fresh work, new voices, and the people who make it happen.
          </p>
        </div>

        <Button
          asChild
          className="h-8 w-fit rounded-control bg-accent px-3.5 text-[12px] font-medium text-accent-foreground hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent"
        >
          <a href="#composer-input">
            <Plus className="mr-1 size-3.5" />
            <span>Share your work</span>
          </a>
        </Button>
      </div>

      {/* FEED TABS (URL driven: ?tab=foryou|following|departments) */}
      <nav
        aria-label="Feed channels"
        className="flex border-b border-line gap-6 overflow-x-auto"
      >
        {FEED_TABS.map((t) => {
          const active = tab === t.id;
          return (
            <Link
              key={t.id}
              href={`/home?tab=${t.id}`}
              className={cn(
                "relative pb-2.5 text-[13px] outline-none transition-colors whitespace-nowrap",
                "after:absolute after:inset-x-0 after:-bottom-px after:h-0.5",
                active
                  ? "font-semibold text-ink after:bg-accent"
                  : "font-normal text-muted hover:text-ink after:bg-transparent",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>

      {/* MAIN TWO-COLUMN LAYOUT */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* Main Feed Column */}
        <div className="min-w-0 flex-1">
          <Suspense fallback={<FeedSkeleton />}>
            <FeedContent
              tab={tab}
              userId={userId}
              userName={userName}
              userAvatar={userAvatar}
            />
          </Suspense>
        </div>

        {/* Right Rail: ~300px on lg, stacked below feed on mobile */}
        <aside
          aria-label="Feed sidebar"
          className="flex w-full shrink-0 flex-col gap-4 lg:w-[290px] xl:w-[300px]"
        >
          {/* CARD 1: Profile Completeness */}
          <section
            aria-labelledby="completeness-title"
            className="flex flex-col gap-3 rounded-card border border-line bg-card p-4 text-ink"
          >
            <div className="flex flex-col gap-0.5">
              <h2 id="completeness-title" className="text-[14px] font-semibold text-ink">
                Your work deserves to be seen.
              </h2>
              <span className="text-[12px] text-muted">
                Your profile is {completeness}% complete
              </span>
            </div>

            {/* Custom token-styled progress bar */}
            <div
              role="progressbar"
              aria-label="Profile completeness"
              aria-valuenow={completeness}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-1.5 w-full overflow-hidden rounded-pill bg-pill"
            >
              <div
                className="h-full rounded-pill bg-accent transition-all duration-300"
                style={{ width: `${completeness}%` }}
              />
            </div>

            {nextActionHref && (
              <Link
                href={nextActionHref}
                className="mt-1 flex w-full items-center justify-center rounded-control border border-line bg-card py-2 px-3 text-[12px] font-medium text-ink transition-colors hover:bg-pill"
              >
                {nextActionLabel}
              </Link>
            )}
          </section>

          {/* CARD 2: People Worth Knowing */}
          <section
            aria-labelledby="suggestions-title"
            className="flex flex-col gap-3 rounded-card border border-line bg-card p-4 text-ink"
          >
            <h2 id="suggestions-title" className="text-[14px] font-semibold text-ink">
              People worth knowing
            </h2>

            <div className="flex flex-col gap-3">
              {displaySuggestions.map((person) => (
                <div key={person.id} className="flex items-center justify-between gap-3">
                  <Link
                    href={`/${person.username}`}
                    className="flex min-w-0 items-center gap-2.5 rounded-control outline-none focus-visible:ring-1 focus-visible:ring-ink"
                  >
                    <Avatar className="size-8 shrink-0">
                      {person.avatar_url && (
                        <AvatarImage src={person.avatar_url} alt={person.full_name} />
                      )}
                      <AvatarFallback className="text-[10px] font-medium bg-pill">
                        {getInitials(person.full_name)}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex min-w-0 flex-col leading-tight">
                      <div className="flex items-center gap-1">
                        <span className="truncate text-[12px] font-semibold text-ink hover:underline">
                          {person.full_name}
                        </span>
                        {person.is_verified && (
                          <CheckCircle2
                            aria-label="Verified professional"
                            className="size-3 shrink-0 text-ink"
                          />
                        )}
                      </div>
                      <span className="truncate text-[10.5px] text-muted">
                        {[person.primary_role, person.city].filter(Boolean).join(" · ") ||
                          "Crewline professional"}
                      </span>
                    </div>
                  </Link>

                  <ConnectButton
                    addresseeId={person.id}
                    addresseeName={person.full_name}
                  />
                </div>
              ))}
            </div>
          </section>

          {/* CARD 3: Open Collaboration Promo */}
          <section
            aria-labelledby="collaboration-title"
            className="flex flex-col gap-2.5 rounded-card border border-line bg-feature-gradient p-4 text-accent-foreground"
          >
            <span className="text-[9px] uppercase tracking-[0.14em] text-accent-foreground/70 font-semibold">
              OPEN COLLABORATION
            </span>

            <div className="flex flex-col gap-1">
              <h2 id="collaboration-title" className="text-[16px] font-semibold text-accent-foreground">
                Stories from the coast
              </h2>
              <p className="text-[12px] leading-relaxed text-accent-foreground/70">
                A short film seeking an editor, costume designer and location sound recordist.
              </p>
            </div>

            <div className="pt-1.5">
              <Link
                href="/projects"
                className="inline-flex items-center rounded-control bg-card px-3.5 py-1.5 text-[12px] font-medium text-ink transition-colors hover:bg-pill outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Explore project ↗
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
