import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/queries";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const paramsSchema = z.object({ id: z.uuid() });

function success<T>(data: T, status = 200) {
  return NextResponse.json({ data, error: null }, { status });
}

function failure(status: number, message: string) {
  return NextResponse.json({ data: null, error: { message } }, { status });
}

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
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

    const { data: membership, error: membershipError } = await db
      .from("conversation_members")
      .select("conversation_id")
      .eq("conversation_id", params.data.id)
      .eq("profile_id", user.id)
      .maybeSingle();

    if (membershipError || !membership) {
      return failure(403, "Conversation access denied");
    }

    const lastReadAt = new Date().toISOString();
    const { error } = await createAdminClient()
      .from("conversation_members")
      .update({ last_read_at: lastReadAt })
      .eq("conversation_id", membership.conversation_id)
      .eq("profile_id", user.id);

    if (error) {
      return failure(500, "Could not mark conversation as read");
    }

    return success({ last_read_at: lastReadAt });
  } catch {
    return failure(500, "Could not mark conversation as read");
  }
}
