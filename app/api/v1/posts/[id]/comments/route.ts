import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const uuidSchema = z.string().uuid("Enter a valid UUID");

const commentsQuerySchema = z.object({
  cursor: z.string().datetime({ offset: true }).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const createCommentSchema = z.object({
  body: z.string().trim().min(1, "Write a comment first").max(1500, "Comment is too long"),
  parentId: uuidSchema.nullable().optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const idParsed = uuidSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ data: null, error: "Invalid post id" }, { status: 400 });
  }

  const { searchParams } = request.nextUrl;
  const parsed = commentsQuerySchema.safeParse({
    cursor: searchParams.get("cursor") ?? undefined,
    limit: searchParams.get("limit") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { data: null, error: parsed.error.issues[0]?.message ?? "Invalid query parameters" },
      { status: 400 },
    );
  }

  const { cursor, limit } = parsed.data;
  const supabase = await createClient();

  let query = supabase
    .from("comments")
    .select("*")
    .eq("post_id", idParsed.data)
    .order("created_at", { ascending: true })
    .limit(limit + 1);

  if (cursor) {
    query = query.gt("created_at", cursor);
  }

  const { data: comments, error } = await query;

  if (error) {
    return NextResponse.json({ data: null, error: "Could not load comments. Please try again." }, { status: 500 });
  }

  const rows = comments ?? [];
  const hasMore = rows.length > limit;
  const sliced = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? (sliced[sliced.length - 1]?.created_at ?? null) : null;

  const authorIds = Array.from(new Set(sliced.map((c) => c.author_id)));

  const authorsRes =
    authorIds.length > 0
      ? await supabase
          .from("profiles")
          .select("id, full_name, username, avatar_url, primary_role, is_verified")
          .in("id", authorIds)
      : { data: [], error: null };

  const authorMap = new Map((authorsRes.data ?? []).map((a) => [a.id, a]));

  const enriched = sliced.map((comment) => ({
    ...comment,
    author: authorMap.get(comment.author_id) ?? {
      id: comment.author_id,
      full_name: "Crewline member",
      username: "member",
      avatar_url: null,
      primary_role: null,
      is_verified: false,
    },
  }));

  return NextResponse.json({ data: enriched, error: null, nextCursor });
}

export async function POST(request: NextRequest, context: RouteContext) {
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

  // Verify post exists
  const { data: post, error: postCheckError } = await supabase
    .from("posts")
    .select("id")
    .eq("id", idParsed.data)
    .maybeSingle();

  if (postCheckError) {
    return NextResponse.json({ data: null, error: "Could not verify post." }, { status: 500 });
  }
  if (!post) {
    return NextResponse.json({ data: null, error: "Post not found" }, { status: 404 });
  }

  const json: unknown = await request.json().catch(() => null);
  const parsed = createCommentSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { data: null, error: parsed.error.issues[0]?.message ?? "Invalid comment payload" },
      { status: 400 },
    );
  }

  const { data: comment, error } = await supabase
    .from("comments")
    .insert({
      post_id: idParsed.data,
      author_id: user.id,
      body: parsed.data.body,
      parent_id: parsed.data.parentId ?? null,
    })
    .select("*")
    .single();

  if (error || !comment) {
    return NextResponse.json(
      { data: null, error: "Failed to post comment. Please try again." },
      { status: 500 },
    );
  }

  const { data: author } = await supabase
    .from("profiles")
    .select("id, full_name, username, avatar_url, primary_role, is_verified")
    .eq("id", user.id)
    .maybeSingle();

  return NextResponse.json(
    {
      data: {
        ...comment,
        author: author ?? {
          id: user.id,
          full_name: "Crewline member",
          username: "member",
          avatar_url: null,
          primary_role: null,
          is_verified: false,
        },
      },
      error: null,
    },
    { status: 201 },
  );
}
