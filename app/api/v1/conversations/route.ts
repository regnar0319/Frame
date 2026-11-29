import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

const startConversationSchema = z.object({ recipientId: z.uuid() });

type LastMessage = {
  body: string | null;
  created_at: string | null;
  sender_id: string;
};

async function loadLatestMessages(
  db: Awaited<ReturnType<typeof createClient>>,
  conversationIds: string[],
): Promise<Map<string, LastMessage>> {
  const latest = new Map<string, LastMessage>();
  const pageSize = 500;
  let offset = 0;

  while (latest.size < conversationIds.length) {
    const { data, error } = await db
      .from("messages")
      .select("conversation_id, body, created_at, sender_id")
      .in("conversation_id", conversationIds)
      .order("created_at", { ascending: false, nullsFirst: false })
      .order("id", { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (error) {
      throw new Error("Could not load messages");
    }

    for (const message of data ?? []) {
      if (!latest.has(message.conversation_id)) {
        latest.set(message.conversation_id, {
          body: message.body,
          created_at: message.created_at,
          sender_id: message.sender_id,
        });
      }
    }

    if (!data || data.length < pageSize) {
      break;
    }
    offset += pageSize;
  }

  return latest;
}

function success<T>(data: T, status = 200) {
  return NextResponse.json({ data, error: null }, { status });
}

function failure(status: number, message: string) {
  return NextResponse.json({ data: null, error: { message } }, { status });
}

export async function GET() {
  try {
    const db = await createClient();
    const user = await getCurrentUser(db);
    if (!user) {
      return failure(401, "Not signed in");
    }

    const { data: memberships, error: membershipsError } = await db
      .from("conversation_members")
      .select("conversation_id, last_read_at")
      .eq("profile_id", user.id);
    if (membershipsError) {
      return failure(500, "Could not load conversations");
    }

    const conversationIds = (memberships ?? []).map(
      (membership) => membership.conversation_id,
    );
    if (conversationIds.length === 0) {
      return success([]);
    }

    const [conversationsResult, membersResult, latestMessages] =
      await Promise.all([
        db
          .from("conversations")
          .select("id, last_message_at")
          .in("id", conversationIds)
          .order("last_message_at", { ascending: false, nullsFirst: false }),
        db
          .from("conversation_members")
          .select("conversation_id, profile_id")
          .in("conversation_id", conversationIds)
          .neq("profile_id", user.id),
        loadLatestMessages(db, conversationIds),
      ]);

    if (conversationsResult.error || membersResult.error) {
      return failure(500, "Could not load conversations");
    }

    const otherMembers = membersResult.data ?? [];
    const profileIds = [...new Set(otherMembers.map((member) => member.profile_id))];
    const profilesResult = profileIds.length
      ? await db
          .from("profiles")
          .select("id, username, full_name, primary_role, avatar_url")
          .in("id", profileIds)
      : { data: [], error: null };

    if (profilesResult.error) {
      return failure(500, "Could not load conversations");
    }

    const membershipByConversation = new Map(
      (memberships ?? []).map((membership) => [
        membership.conversation_id,
        membership.last_read_at,
      ]),
    );
    const otherMemberByConversation = new Map(
      otherMembers.map((member) => [member.conversation_id, member.profile_id]),
    );
    const profileById = new Map(
      (profilesResult.data ?? []).map((profile) => [profile.id, profile]),
    );

    const inbox = (conversationsResult.data ?? []).map((conversation) => {
      const lastMessage = latestMessages.get(conversation.id) ?? null;
      const lastReadAt = membershipByConversation.get(conversation.id);
      const unread =
        conversation.last_message_at !== null &&
        (lastReadAt == null ||
          new Date(conversation.last_message_at).getTime() >
            new Date(lastReadAt).getTime());
      const otherProfileId = otherMemberByConversation.get(conversation.id);

      return {
        id: conversation.id,
        last_message_at: conversation.last_message_at,
        otherMember: otherProfileId
          ? profileById.get(otherProfileId) ?? null
          : null,
        lastMessage,
        unread,
      };
    });

    return success(inbox);
  } catch {
    return failure(500, "Could not load conversations");
  }
}

export async function POST(request: Request) {
  try {
    const db = await createClient();
    const user = await getCurrentUser(db);
    if (!user) {
      return failure(401, "Not signed in");
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return failure(400, "Invalid JSON body");
    }

    const parsed = startConversationSchema.safeParse(body);
    if (!parsed.success) {
      return failure(
        400,
        parsed.error.issues[0]?.message ?? "Invalid recipient",
      );
    }

    const { data, error } = await db.rpc("start_conversation", {
      p_recipient: parsed.data.recipientId,
    });
    if (error) {
      const message = error.message.toLowerCase();
      if (
        message.includes("cannot message yourself") ||
        message.includes("not allowed")
      ) {
        return failure(403, "Cannot start this conversation");
      }
      return failure(500, "Could not start conversation");
    }
    if (!data) {
      return failure(500, "Could not start conversation");
    }

    return success({ id: data });
  } catch {
    return failure(500, "Could not start conversation");
  }
}
