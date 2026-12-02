import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.string().uuid();
const reviewSchema = z.object({
  status: z.enum(["verified", "rejected"]),
  reason: z.string().max(500).optional(),
});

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
    const idResult = idSchema.safeParse(rawId);
    if (!idResult.success) {
      return NextResponse.json(
        { data: null, error: "Invalid request ID" },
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

    const validation = reviewSchema.safeParse(rawBody);
    if (!validation.success) {
      return NextResponse.json(
        {
          data: null,
          error: validation.error.issues[0]?.message ?? "Invalid request",
        },
        { status: 400 },
      );
    }

    const { error } = await supabase.rpc(
      "review_organization_verification",
      {
        p_request: idResult.data,
        p_status: validation.data.status,
        p_reason: validation.data.reason ?? undefined,
      },
    );

    if (error) {
      if (error.message.includes("not authorized")) {
        return NextResponse.json(
          { data: null, error: "Forbidden" },
          { status: 403 },
        );
      }
      if (error.message.includes("does not exist or is not pending")) {
        return NextResponse.json(
          {
            data: null,
            error: "Request does not exist or is no longer pending",
          },
          { status: 409 },
        );
      }
      throw new Error(error.message);
    }

    return NextResponse.json({ data: { ok: true }, error: null });
  } catch {
    return NextResponse.json(
      { data: null, error: "Something went wrong" },
      { status: 500 },
    );
  }
}
