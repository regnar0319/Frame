import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { FeedPost } from "@/components/features/PostCard";

const uuidSchema = z.string().uuid("Enter a valid UUID");
const postKindSchema = z.enum(["post", "video", "photo", "behind_the_scenes", "showreel"]);

const updatePostSchema = z.object({
  body: z.string().trim().min(1).max(3000).optional(),
  label: z.string().trim().max(60).nullable().optional(),
  kind: postKindSchema.optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const idParsed = uuidSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ data: null, error: "Invalid post id" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: post, error } = await supabase
    .from("posts")
    .select("*")
    .eq("id", idParsed.data)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ data: null, error: "Could not retrieve post. Please try again." }, { status: 500 });
  }
  if (!post) {
    return NextResponse.json({ data: null, error: "Post not found" }, { status: 404 });
  }

  const [authorRes, departmentRes, mediaRes, savedByRes, likeRes, bookmarkRes] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, username, avatar_url, headline, primary_role, city, is_verified")
        .eq("id", post.author_id)
        .maybeSingle(),
      post.department_id !== null
        ? supabase
            .from("departments")
            .select("id, name, slug")
            .eq("id", post.department_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      supabase
        .from("post_media")
        .select(
          "position, media_assets(id, kind, storage_path, thumbnail_url, width, height, duration_seconds)",
        )
        .eq("post_id", post.id)
        .order("position", { ascending: true }),
      supabase.rpc("saved_by_departments", { p_post: post.id }),
      user
        ? supabase
            .from("likes")
            .select("target_id")
            .eq("user_id", user.id)
            .eq("target_type", "post")
            .eq("target_id", post.id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      user
        ? supabase
            .from("bookmarks")
            .select("target_id")
            .eq("user_id", user.id)
            .eq("target_type", "post")
            .eq("target_id", post.id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);

  const enriched: FeedPost = {
    ...post,
    author: authorRes.data ?? {
      id: post.author_id,
      full_name: "CineFile member",
      username: "member",
      avatar_url: null,
      headline: null,
      primary_role: null,
      city: null,
      is_verified: false,
    },
    department: departmentRes.data ?? null,
    media: (mediaRes.data ?? [])
      .map((row) =>
        row.media_assets
          ? { ...row.media_assets, position: row.position ?? 0 }
          : null,
      )
      .filter((item): item is NonNullable<typeof item> => item !== null),
    liked: Boolean(likeRes.data),
    saved: Boolean(bookmarkRes.data),
    savedByDepartments: savedByRes.error ? [] : (savedByRes.data ?? []),
  };

  return NextResponse.json({ data: enriched, error: null });
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const idParsed = uuidSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ data: null, error: "Invalid post id" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 });
  }

  // Author check: 404 if post doesn't exist, 403 if not author
  const { data: existingPost, error: checkError } = await supabase
    .from("posts")
    .select("id, author_id")
    .eq("id", idParsed.data)
    .maybeSingle();

  if (checkError) {
    return NextResponse.json({ data: null, error: "Could not retrieve post. Please try again." }, { status: 500 });
  }
  if (!existingPost) {
    return NextResponse.json({ data: null, error: "Post not found" }, { status: 404 });
  }
  if (existingPost.author_id !== user.id) {
    return NextResponse.json(
      { data: null, error: "Forbidden: You can only edit your own posts" },
      { status: 403 },
    );
  }

  const json: unknown = await request.json().catch(() => null);
  const parsed = updatePostSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { data: null, error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
      { status: 400 },
    );
  }

  const { data, error } = await supabase
    .from("posts")
    .update(parsed.data)
    .eq("id", idParsed.data)
    .eq("author_id", user.id)
    .select("*")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ data: null, error: "Could not update post. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ data, error: null });
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const idParsed = uuidSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ data: null, error: "Invalid post id" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 });
  }

  // Author check: 404 if post doesn't exist, 403 if not author
  const { data: existingPost, error: checkError } = await supabase
    .from("posts")
    .select("id, author_id")
    .eq("id", idParsed.data)
    .maybeSingle();

  if (checkError) {
    return NextResponse.json({ data: null, error: "Could not retrieve post. Please try again." }, { status: 500 });
  }
  if (!existingPost) {
    return NextResponse.json({ data: null, error: "Post not found" }, { status: 404 });
  }
  if (existingPost.author_id !== user.id) {
    return NextResponse.json(
      { data: null, error: "Forbidden: You can only delete your own posts" },
      { status: 403 },
    );
  }

  const { error } = await supabase
    .from("posts")
    .delete()
    .eq("id", idParsed.data)
    .eq("author_id", user.id);

  if (error) {
    return NextResponse.json({ data: null, error: "Could not delete post. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ data: { deleted: true }, error: null });
}
