import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "../../_lib/helpers";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const contactSchema = z.object({
  message: z.string().min(1).max(2000).optional(),
});

function failure(status: number, message: string) {
  return NextResponse.json({ data: null, error: message }, { status });
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return failure(400, "Invalid project ID");
    }

    const db = await createClient();
    const user = await getCurrentUser(db);
    if (!user) {
      return failure(401, "Not authenticated");
    }

    let body: unknown = {};
    const requestBody = await request.text();
    if (requestBody.length > 0) {
      try {
        body = JSON.parse(requestBody) as unknown;
      } catch {
        return failure(400, "Invalid request body");
      }
    }

    const parsedBody = contactSchema.safeParse(body);
    if (!parsedBody.success) {
      return failure(
        400,
        parsedBody.error.issues[0]?.message ?? "Invalid request body",
      );
    }

    const { data: project, error: projectError } = await db
      .from("projects")
      .select("owner_id")
      .eq("id", parsedId.data)
      .maybeSingle();
    if (projectError) {
      return failure(500, "Could not load project");
    }
    if (!project) {
      return failure(404, "Project not found");
    }
    if (project.owner_id === user.id) {
      return failure(400, "You own this project");
    }

    const { data: conversationId, error: conversationError } = await db.rpc(
      "start_conversation",
      { p_recipient: project.owner_id },
    );
    if (conversationError) {
      const message = conversationError.message.toLowerCase();
      if (message.includes("not authenticated")) {
        return failure(401, "Not authenticated");
      }
      if (message.includes("not allowed")) {
        return failure(403, "Not allowed");
      }
      return failure(500, "Could not start conversation");
    }
    if (!conversationId) {
      return failure(500, "Could not start conversation");
    }

    if (parsedBody.data.message !== undefined) {
      const { error: messageError } = await db.from("messages").insert({
        conversation_id: conversationId,
        sender_id: user.id,
        body: parsedBody.data.message,
      });
      if (messageError) {
        return failure(500, "Could not send message");
      }
    }

    return NextResponse.json({
      data: { conversationId },
      error: null,
    });
  } catch {
    return failure(
      500,
      "An unexpected error occurred while processing contact request",
    );
  }
}
