import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.string().uuid();
const statusSchema = z
  .object({
    status: z.enum(["approved", "paid", "released"]),
  })
  .strict();

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { data: null, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { id: rawId } = await params;
    const idValidation = idSchema.safeParse(rawId);
    if (!idValidation.success) {
      return NextResponse.json(
        {
          data: null,
          error: idValidation.error.issues[0]?.message ?? "Invalid payout ID",
        },
        { status: 400 },
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { data: null, error: "Invalid JSON body" },
        { status: 400 },
      );
    }

    const validation = statusSchema.safeParse(rawBody);
    if (!validation.success) {
      return NextResponse.json(
        {
          data: null,
          error: validation.error.issues[0]?.message ?? "Invalid request",
        },
        { status: 400 },
      );
    }

    const { error } = await supabase.rpc("transition_payout", {
      p_id: idValidation.data,
      p_to: validation.data.status,
    });
    if (error) {
      const message = error.message.toLowerCase();
      if (
        error.code === "42501" ||
        message.includes("permission denied") ||
        message.includes("not authorized") ||
        message.includes("not authenticated") ||
        message.includes("crew members cannot transition their own payouts")
      ) {
        return NextResponse.json(
          { data: null, error: "You can't update this payout" },
          { status: 403 },
        );
      }
      if (message.includes("invalid payout transition")) {
        return NextResponse.json(
          {
            data: null,
            error: "That change isn't allowed from the current status",
          },
          { status: 409 },
        );
      }
      if (message.includes("payout does not exist")) {
        return NextResponse.json(
          { data: null, error: "Not found" },
          { status: 404 },
        );
      }
      return NextResponse.json(
        { data: null, error: "Something went wrong" },
        { status: 500 },
      );
    }

    return NextResponse.json({ data: { ok: true }, error: null });
  } catch {
    return NextResponse.json(
      { data: null, error: "Something went wrong" },
      { status: 500 },
    );
  }
}
