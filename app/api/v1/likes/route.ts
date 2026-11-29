import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const uuidSchema = z.string().uuid("Enter a valid UUID");
const likeTargetSchema = z.enum(["post", "comment"]);

const likeBodySchema = z.object({
  targetType: likeTargetSchema,
  targetId: uuidSchema,
});

async function getLikesCount(
  supabase: Awaited<ReturnType<typeof createClient>>,
  targetType: "post" | "comment",
  targetId: string,
): Promise<number> {
  if (targetType === "post") {
    const { data } = await supabase
      .from("posts")
      .select("likes_count")
      .eq("id", targetId)
      .maybeSingle();
    return data?.likes_count ?? 0;
  }
  const { data } = await supabase
    .from("comments")
    .select("likes_count")
    .eq("id", targetId)
    .maybeSingle();
  return data?.likes_count ?? 0;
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
  const parsed = likeBodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { data: null, error: parsed.error.issues[0]?.message ?? "Invalid like payload" },
      { status: 400 },
    );
  }

  const { error } = await supabase.from("likes").upsert(
    {
      user_id: user.id,
      target_type: parsed.data.targetType,
      target_id: parsed.data.targetId,
    },
    { onConflict: "user_id,target_type,target_id", ignoreDuplicates: true },
  );

  if (error) {
    return NextResponse.json(
      { data: null, error: "Could not update like. Please try again." },
      { status: 500 },
    );
  }

  const likesCount = await getLikesCount(
    supabase,
    parsed.data.targetType,
    parsed.data.targetId,
  );

  return NextResponse.json({
    data: { liked: true, likesCount },
    error: null,
  });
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
  const parsed = likeBodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { data: null, error: parsed.error.issues[0]?.message ?? "Invalid unlike payload" },
      { status: 400 },
    );
  }

  const { error } = await supabase
    .from("likes")
    .delete()
    .eq("user_id", user.id)
    .eq("target_type", parsed.data.targetType)
    .eq("target_id", parsed.data.targetId);

  if (error) {
    return NextResponse.json(
      { data: null, error: "Could not update like. Please try again." },
      { status: 500 },
    );
  }

  const likesCount = await getLikesCount(
    supabase,
    parsed.data.targetType,
    parsed.data.targetId,
  );

  return NextResponse.json({
    data: { liked: false, likesCount },
    error: null,
  });
}
