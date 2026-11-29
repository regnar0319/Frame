import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const uuidSchema = z.string().uuid("Enter a valid UUID");

type RouteContext = { params: Promise<{ id: string }> };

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
    .select("id, shares_count")
    .eq("id", idParsed.data)
    .maybeSingle();

  if (postCheckError) {
    return NextResponse.json({ data: null, error: "Could not verify post." }, { status: 500 });
  }
  if (!post) {
    return NextResponse.json({ data: null, error: "Post not found" }, { status: 404 });
  }

  const { error: shareError } = await supabase
    .from("post_shares")
    .upsert(
      { post_id: idParsed.data, user_id: user.id },
      { onConflict: "post_id,user_id", ignoreDuplicates: true },
    );

  if (shareError) {
    return NextResponse.json(
      { data: null, error: "Failed to record share. Please try again." },
      { status: 500 },
    );
  }

  const { data: updatedPost } = await supabase
    .from("posts")
    .select("shares_count")
    .eq("id", idParsed.data)
    .maybeSingle();

  const link = `${request.nextUrl.origin}/home?post=${idParsed.data}`;

  return NextResponse.json({
    data: {
      link,
      shareUrl: link,
      shared: true,
      sharesCount: updatedPost?.shares_count ?? post.shares_count ?? 1,
    },
    error: null,
  });
}
