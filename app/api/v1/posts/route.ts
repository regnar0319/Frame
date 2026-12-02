import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { FeedPost } from "@/components/features/PostCard";

const uuidSchema = z.string().uuid("Enter a valid UUID");
const postKindSchema = z.enum(["post", "video", "photo", "behind_the_scenes", "showreel"]);

const createPostSchema = z
  .object({
    kind: postKindSchema.default("post"),
    body: z.string().trim().max(3000, "Post body is too long").nullable().optional(),
    label: z.string().trim().max(60, "Label is too long").nullable().optional(),
    mediaIds: z.array(uuidSchema).max(6).optional().default([]),
    mediaUrl: z
      .string()
      .trim()
      .refine(
        (val) => {
          if (!val) return true;
          try {
            if (val.startsWith("/")) return true; // Local static asset
            const parsed = new URL(val);
            return parsed.protocol === "http:" || parsed.protocol === "https:";
          } catch {
            return false;
          }
        },
        { message: "Media URL must be a valid http(s) URL or local path" },
      )
      .nullable()
      .optional(),
    projectId: uuidSchema.nullable().optional(),
    departmentId: z.number().int().positive().nullable().optional(),
    collectiveId: uuidSchema.nullable().optional(),
  })
  .refine(
    (val) =>
      Boolean(val.body && val.body.length > 0) ||
      val.mediaIds.length > 0 ||
      Boolean(val.mediaUrl && val.mediaUrl.length > 0),
    { message: "Write something or attach media to share a post." },
  );

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 });
  }

  const json: unknown = await request.json().catch(() => null);
  const parsed = createPostSchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json(
      { data: null, error: parsed.error.issues[0]?.message ?? "Invalid post payload" },
      { status: 400 },
    );
  }

  const { kind, body, label, mediaIds, mediaUrl, projectId, departmentId, collectiveId } =
    parsed.data;

  // Validate mediaIds ownership to prevent linking other users' assets
  if (mediaIds.length > 0) {
    const { data: userOwnedAssets, error: ownerCheckError } = await supabase
      .from("media_assets")
      .select("id")
      .in("id", mediaIds)
      .eq("owner_id", user.id);

    if (ownerCheckError || !userOwnedAssets || userOwnedAssets.length !== mediaIds.length) {
      return NextResponse.json(
        { data: null, error: "One or more media assets do not exist or belong to another user" },
        { status: 400 },
      );
    }
  }

  const { data: post, error: insertError } = await supabase
    .from("posts")
    .insert({
      author_id: user.id,
      kind,
      body: body ?? null,
      label: label ?? null,
      project_id: projectId ?? null,
      department_id: departmentId ?? null,
      collective_id: collectiveId ?? null,
      visibility: "public",
    })
    .select("*")
    .single();

  if (insertError || !post) {
    return NextResponse.json(
      { data: null, error: "Failed to create post. Please try again." },
      { status: 500 },
    );
  }

  const finalMediaIds = [...mediaIds];
  let createdAssetId: string | null = null;

  // If a mediaUrl is provided and no mediaIds exist, persist the media asset
  if (mediaUrl && finalMediaIds.length === 0) {
    const mediaKind =
      kind === "video" || /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(mediaUrl)
        ? "video"
        : "image";

    const { data: asset, error: assetError } = await supabase
      .from("media_assets")
      .insert({
        owner_id: user.id,
        kind: mediaKind,
        storage_path: mediaUrl,
        thumbnail_url: mediaUrl,
        duration_seconds: mediaKind === "video" ? 42 : null,
      })
      .select("id")
      .single();

    if (assetError || !asset) {
      // Rollback post creation to prevent incomplete post without its media
      await supabase.from("posts").delete().eq("id", post.id);
      return NextResponse.json(
        { data: null, error: "Failed to create media asset. Please try again." },
        { status: 500 },
      );
    }

    createdAssetId = asset.id;
    finalMediaIds.push(asset.id);
  }

  if (finalMediaIds.length > 0) {
    const mediaRows = finalMediaIds.map((mediaId, index) => ({
      post_id: post.id,
      media_id: mediaId,
      position: index,
    }));
    const { error: mediaError } = await supabase.from("post_media").insert(mediaRows);
    if (mediaError) {
      // Rollback post and any newly created media asset to prevent orphaned/incomplete records
      await supabase.from("posts").delete().eq("id", post.id);
      if (createdAssetId) {
        await supabase.from("media_assets").delete().eq("id", createdAssetId);
      }
      return NextResponse.json(
        { data: null, error: "Failed to link media to post. Please try again." },
        { status: 500 },
      );
    }
  }

  const [authorRes, departmentRes, mediaRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, username, avatar_url, headline, primary_role, city, is_verified")
      .eq("id", user.id)
      .maybeSingle(),
    post.department_id !== null
      ? supabase
          .from("departments")
          .select("id, name, slug")
          .eq("id", post.department_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    finalMediaIds.length > 0
      ? supabase
          .from("post_media")
          .select(
            "position, media_assets(id, kind, storage_path, thumbnail_url, width, height, duration_seconds)",
          )
          .eq("post_id", post.id)
          .order("position", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
  ]);

  const mappedMedia = (mediaRes.data ?? [])
    .map((row) =>
      row.media_assets
        ? {
            ...row.media_assets,
            position: row.position ?? 0,
          }
        : null,
    )
    .filter((item): item is NonNullable<typeof item> => item !== null);

  // Fallback to mediaUrl if database read didn't return joined assets
  if (mappedMedia.length === 0 && mediaUrl) {
    mappedMedia.push({
      id: `asset-${post.id}`,
      kind: kind === "video" ? "video" : "image",
      storage_path: mediaUrl,
      thumbnail_url: mediaUrl,
      width: 1920,
      height: 1080,
      duration_seconds: kind === "video" ? 42 : null,
      position: 0,
    });
  }

  const enriched: FeedPost = {
    ...post,
    author: authorRes.data ?? {
      id: user.id,
      full_name: "CineFile member",
      username: "member",
      avatar_url: null,
      headline: null,
      primary_role: null,
      city: null,
      is_verified: false,
    },
    department: departmentRes.data ?? null,
    media: mappedMedia,
    liked: false,
    saved: false,
    savedByDepartments: [],
  };

  return NextResponse.json({ data: enriched, error: null }, { status: 201 });
}
