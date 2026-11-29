import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validators";

const createConnectionSchema = z.object({
  addresseeId: uuidSchema,
  note: z.string().trim().max(300, "Note is too long").optional(),
});

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // In production, require real authenticated user session
  if (!user) {
    // In dev preview mode, gracefully return simulated response if unauthenticated
    if (process.env.NODE_ENV === "development") {
      const json: unknown = await request.json().catch(() => null);
      const parsed = createConnectionSchema.safeParse(json);
      if (!parsed.success) {
        return NextResponse.json(
          { data: null, error: parsed.error.issues[0]?.message ?? "Invalid connection payload" },
          { status: 400 },
        );
      }

      // Check self-connection against development preview user ID
      const demoUserId = "00000000-0000-4000-8000-000000000010";
      if (parsed.data.addresseeId === demoUserId) {
        return NextResponse.json(
          { data: null, error: "You cannot connect with yourself" },
          { status: 400 },
        );
      }

      return NextResponse.json({
        data: {
          status: "pending",
          addresseeId: parsed.data.addresseeId,
          simulated: true,
        },
        error: null,
      });
    }

    return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 });
  }

  const json: unknown = await request.json().catch(() => null);
  const parsed = createConnectionSchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json(
      { data: null, error: parsed.error.issues[0]?.message ?? "Invalid connection payload" },
      { status: 400 },
    );
  }

  const { addresseeId, note } = parsed.data;

  // Prevent self-connection
  if (user.id === addresseeId) {
    return NextResponse.json(
      { data: null, error: "You cannot connect with yourself" },
      { status: 400 },
    );
  }

  // Check if connection already exists in either direction
  const { data: existing, error: checkError } = await supabase
    .from("connections")
    .select("id, status, requester_id, addressee_id")
    .or(
      `and(requester_id.eq.${user.id},addressee_id.eq.${addresseeId}),and(requester_id.eq.${addresseeId},addressee_id.eq.${user.id})`,
    )
    .maybeSingle();

  if (checkError) {
    return NextResponse.json({ data: null, error: checkError.message }, { status: 500 });
  }

  if (existing) {
    // 1. Accepted: already connected
    if (existing.status === "accepted") {
      return NextResponse.json({
        data: {
          id: existing.id,
          status: "accepted",
          addresseeId,
          alreadyExists: true,
        },
        error: null,
      });
    }

    // 2. Pending: request is already pending (either outgoing or incoming)
    if (existing.status === "pending") {
      return NextResponse.json({
        data: {
          id: existing.id,
          status: "pending",
          addresseeId,
          isIncoming: existing.addressee_id === user.id,
          alreadyExists: true,
        },
        error: null,
      });
    }

    // 3. Declined: if previously declined, delete stale row so a fresh invite can be created
    if (existing.status === "declined") {
      const { error: deleteError } = await supabase
        .from("connections")
        .delete()
        .eq("id", existing.id);

      if (deleteError) {
        return NextResponse.json(
          { data: null, error: deleteError.message },
          { status: 500 },
        );
      }
      // Stale record cleaned up, continue to insert new pending request below
    }
  }

  // Insert new pending connection
  const { data: connection, error: insertError } = await supabase
    .from("connections")
    .insert({
      requester_id: user.id,
      addressee_id: addresseeId,
      status: "pending",
      note: note ?? null,
    })
    .select("id, status, requester_id, addressee_id, created_at")
    .single();

  if (insertError) {
    return NextResponse.json({ data: null, error: insertError.message }, { status: 500 });
  }

  return NextResponse.json(
    {
      data: {
        id: connection.id,
        status: connection.status ?? "pending",
        addresseeId,
      },
      error: null,
    },
    { status: 201 },
  );
}
