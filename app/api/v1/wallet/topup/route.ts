// PROTOTYPE ONLY: simulates a successful UPI/card payment. Replace with a real payment-gateway webhook before launch.
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/queries";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const topupSchema = z.object({
  packId: z.number().int(),
  method: z.enum(["upi", "card", "netbanking"]),
});

function success<T>(data: T, status = 200) {
  return NextResponse.json({ data, error: null }, { status });
}

function failure(status: number, message: string) {
  return NextResponse.json({ data: null, error: { message } }, { status });
}

export async function POST(request: Request) {
  if (process.env.ALLOW_SIMULATED_PAYMENTS !== "true") {
    return failure(403, "Simulated payments are disabled");
  }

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

    const parsed = topupSchema.safeParse(body);
    if (!parsed.success) {
      return failure(
        400,
        parsed.error.issues[0]?.message ?? "Invalid request body",
      );
    }

    const { data: pack, error: packError } = await db
      .from("credit_packs")
      .select("id, credits, price_paise")
      .eq("id", parsed.data.packId)
      .eq("is_active", true)
      .maybeSingle();

    if (packError) {
      return failure(500, "Could not complete the payment");
    }
    if (!pack) {
      return failure(404, "Pack not found");
    }

    const admin = createAdminClient();
    const { data: payment, error: paymentError } = await admin
      .from("payments")
      .insert({
        profile_id: user.id,
        pack_id: pack.id,
        amount_paise: pack.price_paise,
        method: parsed.data.method,
        status: "paid",
      })
      .select("id")
      .single();

    if (paymentError || !payment) {
      return failure(500, "Could not complete the payment");
    }

    const { data: balance, error: grantError } = await admin.rpc(
      "grant_credits_for_payment",
      { p_payment: payment.id },
    );
    if (grantError || typeof balance !== "number") {
      return failure(500, "Could not complete the payment");
    }

    return success({ balance, creditsAdded: pack.credits });
  } catch {
    return failure(500, "Could not complete the payment");
  }
}
