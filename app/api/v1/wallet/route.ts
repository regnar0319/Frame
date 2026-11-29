import { NextResponse } from "next/server";
import { getCurrentUser, type Db } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

function success<T>(data: T, status = 200) {
  return NextResponse.json({ data, error: null }, { status });
}

function failure(status: number, message: string) {
  return NextResponse.json({ data: null, error: { message } }, { status });
}

async function loadWalletBalance(
  db: Db,
  profileId: string,
): Promise<{ balance: number; failed: boolean }> {
  try {
    const { data, error } = await db
      .from("wallets")
      .select("balance")
      .eq("profile_id", profileId)
      .maybeSingle();

    if (error) {
      return { balance: 0, failed: true };
    }

    return { balance: data?.balance ?? 0, failed: false };
  } catch {
    return { balance: 0, failed: true };
  }
}

async function loadList<T>(
  query: PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  try {
    const { data, error } = await query;
    return error || !data ? [] : data;
  } catch {
    return [];
  }
}

export async function GET() {
  try {
    const db = await createClient();
    const user = await getCurrentUser(db);
    if (!user) {
      return failure(401, "Not signed in");
    }

    const [wallet, packs, products, transactions] = await Promise.all([
      loadWalletBalance(db, user.id),
      loadList(
        db
          .from("credit_packs")
          .select("id, credits, price_paise, tagline")
          .eq("is_active", true)
          .order("credits", { ascending: true }),
      ),
      loadList(
        db
          .from("credit_products")
          .select("code, cost, description")
          .eq("is_active", true),
      ),
      loadList(
        db
          .from("credit_transactions")
          .select("id, amount, type, reason, balance_after, created_at")
          .eq("profile_id", user.id)
          .order("created_at", { ascending: false })
          .limit(20),
      ),
    ]);

    if (wallet.failed) {
      return failure(500, "Could not load wallet");
    }

    return success({
      balance: wallet.balance,
      packs,
      products,
      transactions,
    });
  } catch {
    return failure(500, "Could not load wallet");
  }
}
