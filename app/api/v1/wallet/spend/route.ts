import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validators/common";

const spendSchema = z.object({
  product: z.string().min(1),
  targetId: uuidSchema.optional(),
  message: z.string().max(500).optional(),
});

function success<T>(data: T, status = 200) {
  return NextResponse.json({ data, error: null }, { status });
}

function failure(status: number, message: string) {
  return NextResponse.json({ data: null, error: { message } }, { status });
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

    const parsed = spendSchema.safeParse(body);
    if (!parsed.success) {
      return failure(
        400,
        parsed.error.issues[0]?.message ?? "Invalid request body",
      );
    }

    const rpcArgs: {
      p_product: string;
      p_target?: string;
      p_message?: string;
    } = { p_product: parsed.data.product };
    if (parsed.data.targetId !== undefined) {
      rpcArgs.p_target = parsed.data.targetId;
    }
    if (parsed.data.message !== undefined) {
      rpcArgs.p_message = parsed.data.message;
    }

    const { data, error } = await db.rpc("spend_credits", rpcArgs);
    if (error) {
      const message = error.message.toLowerCase();
      if (message.includes("insufficient credits")) {
        return failure(402, "Not enough credits");
      }
      if (message.includes("unknown product")) {
        return failure(400, "Unknown product");
      }
      return failure(500, "Could not spend credits");
    }
    if (typeof data !== "number") {
      return failure(500, "Could not spend credits");
    }

    return success({ balance: data });
  } catch {
    return failure(500, "Could not spend credits");
  }
}
