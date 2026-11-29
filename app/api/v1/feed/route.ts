import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { cursorQuerySchema } from "@/lib/validators";
import type { FeedPost } from "@/components/features/PostCard";
import type { Database } from "@/types/database";

const feedQuerySchema = z.object({
  tab: z.enum(["foryou", "following", "departments"]).default("foryou"),
  cursor: z.string().datetime({ offset: true }).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

type RawPost = Database["public"]["Tables"]["posts"]["Row"];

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

  const authorMap = new Map(
    (authorsRes.data ?? []).map((a) => [a.id, a]),
  );

  const departmentMap = new Map(
    (departmentsRes.data ?? []).map((d) => [d.id, d]),
  );

  const likedSet = new Set((likesRes.data ?? []).map((l) => l.target_id));
  const savedSet = new Set((bookmarksRes.data ?? []).map((b) => b.target_id));
  const savedByMap = new Map(
    savedByResults.map((item) => [item.postId, item.departments]),
  );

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

  return posts.map((post) => {
    const author = authorMap.get(post.author_id) ?? {
      id: post.author_id,
      full_name: "Crewline member",
      username: "member",
      avatar_url: null,
      headline: null,
      primary_role: null,
      city: null,
      is_verified: false,
    };

    const department =
      post.department_id !== null ? (departmentMap.get(post.department_id) ?? null) : null;

    return {
      ...post,
      author,
      department,
      media: mediaMap.get(post.id) ?? [],
      liked: likedSet.has(post.id),
      saved: savedSet.has(post.id),
      savedByDepartments: savedByMap.get(post.id) ?? [],
    };
  });
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    if (process.env.NODE_ENV === "development") {
      return NextResponse.json({
        data: [],
        error: null,
        nextCursor: null,
      });
    }
    return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const parsed = feedQuerySchema.safeParse({
    tab: searchParams.get("tab") ?? undefined,
    cursor: searchParams.get("cursor") ?? undefined,
    limit: searchParams.get("limit") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { data: null, error: parsed.error.issues[0]?.message ?? "Invalid feed query parameters", nextCursor: null },
      { status: 400 },
    );
  }

  const { tab, cursor, limit } = parsed.data;

  const { data: rawPosts, error } = await supabase.rpc("get_feed", {
    p_tab: tab,
    p_before: cursor,
    p_limit: limit + 1,
  });

  if (error) {
    return NextResponse.json(
      { data: null, error: "Could not load feed. Please try again.", nextCursor: null },
      { status: 500 },
    );
  }

  const rows = rawPosts ?? [];
  const hasMore = rows.length > limit;
  const sliced = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? (sliced[sliced.length - 1]?.created_at ?? null) : null;

  const enriched = await enrichFeedPosts(supabase, sliced, user.id);

  return NextResponse.json({
    data: enriched,
    error: null,
    nextCursor,
  });
}
