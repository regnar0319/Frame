import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

const paramsSchema = z.object({ id: z.uuid() });
const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
const messageSchema = z.object({
  body: z.string().min(1).max(2000),
});

function success<T>(data: T, status = 200) {
  return NextResponse.json({ data, error: null }, { status });
}

function failure(status: number, message: string) {
  return NextResponse.json({ data: null, error: { message } }, { status });
}

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    const db = await createClient();
    const user = await getCurrentUser(db);
    if (!user) {
      return failure(401, "Not signed in");
    }

    const params = paramsSchema.safeParse(await context.params);
    if (!params.success) {
      return failure(400, "Invalid conversation");
    }
    const query = querySchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    if (!query.success) {
      return failure(400, "Invalid message limit");
    }

    const { data, error } = await db
      .from("messages")
      .select("id, conversation_id, sender_id, body, created_at")
      .eq("conversation_id", params.data.id)
      .order("created_at", { ascending: false, nullsFirst: false })
      .order("id", { ascending: false })
      .limit(query.data.limit);

    if (error) {
      return failure(500, "Could not load messages");
    }

    return success([...(data ?? [])].reverse());
  } catch {
    return failure(500, "Could not load messages");
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const db = await createClient();
    const user = await getCurrentUser(db);
    if (!user) {
      return failure(401, "Not signed in");
    }

    const params = paramsSchema.safeParse(await context.params);
    if (!params.success) {
      return failure(400, "Invalid conversation");
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return failure(400, "Invalid JSON body");
    }

    const parsed = messageSchema.safeParse(body);
    if (!parsed.success) {
      return failure(
        400,
        parsed.error.issues[0]?.message ?? "Invalid message",
      );
    }

    const { data, error } = await db
      .from("messages")
      .insert({
        conversation_id: params.data.id,
        sender_id: user.id,
        body: parsed.data.body,
      })
      .select("id, conversation_id, sender_id, body, created_at")
      .single();

    if (error) {
      return failure(
        error.code === "42501" ? 403 : 500,
        "Could not send message",
      );
    }

    return success(data, 201);
  } catch {
    return failure(500, "Could not send message");
  }
}
