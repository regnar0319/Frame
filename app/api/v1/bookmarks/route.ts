import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const uuidSchema = z.string().uuid("Enter a valid UUID");
const bookmarkTargetSchema = z
  .enum(["post", "project", "job", "opportunity"])
  .transform((val): "post" | "project" | "job" => (val === "opportunity" ? "job" : val));

const bookmarkQuerySchema = z.object({
  type: bookmarkTargetSchema.optional(),
  cursor: z.string().datetime({ offset: true }).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const bookmarkBodySchema = z.object({
  targetType: bookmarkTargetSchema,
  targetId: uuidSchema,
});

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const parsed = bookmarkQuerySchema.safeParse({
    type: searchParams.get("type") ?? undefined,
    cursor: searchParams.get("cursor") ?? undefined,
    limit: searchParams.get("limit") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { data: null, error: parsed.error.issues[0]?.message ?? "Invalid query parameters" },
      { status: 400 },
    );
  }

  const { type, cursor, limit } = parsed.data;

  let query = supabase
    .from("bookmarks")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(limit + 1);

  if (type) {
    query = query.eq("target_type", type);
  }

  if (cursor) {
    query = query.lt("created_at", cursor);
  }

  const { data: bookmarks, error } = await query;

  if (error) {
    return NextResponse.json(
      { data: null, error: "Could not retrieve bookmarks. Please try again." },
      { status: 500 },
    );
  }

  const rows = bookmarks ?? [];
  const hasMore = rows.length > limit;
  const sliced = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? (sliced[sliced.length - 1]?.created_at ?? null) : null;

  return NextResponse.json({
    data: sliced,
    error: null,
    nextCursor,
  });
}

export async function PUT(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 });
  }

  const json: unknown = await request.json().catch(() => null);
  const parsed = bookmarkBodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { data: null, error: parsed.error.issues[0]?.message ?? "Invalid bookmark payload" },
      { status: 400 },
    );
  }

  const { error } = await supabase.from("bookmarks").upsert(
    {
      user_id: user.id,
      target_type: parsed.data.targetType,
      target_id: parsed.data.targetId,
    },
    { onConflict: "user_id,target_type,target_id", ignoreDuplicates: true },
  );

  if (error) {
    return NextResponse.json(
      { data: null, error: "Could not save bookmark. Please try again." },
      { status: 500 },
    );
  }

  return NextResponse.json({ data: { saved: true }, error: null });
}

export async function DELETE(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 });
  }

  const json: unknown = await request.json().catch(() => null);
  const parsed = bookmarkBodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { data: null, error: parsed.error.issues[0]?.message ?? "Invalid bookmark payload" },
      { status: 400 },
    );
  }

  const { error } = await supabase
    .from("bookmarks")
    .delete()
    .eq("user_id", user.id)
    .eq("target_type", parsed.data.targetType)
    .eq("target_id", parsed.data.targetId);

  if (error) {
    return NextResponse.json(
      { data: null, error: "Could not remove bookmark. Please try again." },
      { status: 500 },
    );
  }

  return NextResponse.json({ data: { saved: false }, error: null });
}
