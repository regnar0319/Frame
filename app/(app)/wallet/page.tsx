import { redirect } from "next/navigation";
import CheckoutDialog from "@/components/features/CheckoutDialog";
import WalletBalance from "@/components/features/WalletBalance";
import { Card } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});
const numberFormatter = new Intl.NumberFormat("en-IN");

export default async function WalletPage() {
  const db = await createClient();
  let user;
  try {
    user = await getCurrentUser(db);
  } catch {
    return (
      <main className="min-h-screen bg-canvas p-6">
        <p className="text-body text-muted" role="alert">
          Could not load your wallet.
        </p>
      </main>
    );
  }

  if (!user) {
    redirect("/login");
  }

  const [walletResult, packsResult, productsResult, transactionsResult] =
    await Promise.all([
      db
        .from("wallets")
        .select("balance")
        .eq("profile_id", user.id)
        .maybeSingle(),
      db
        .from("credit_packs")
        .select("id, credits, price_paise, tagline")
        .eq("is_active", true)
        .order("credits", { ascending: true }),
      db
        .from("credit_products")
        .select("code, cost, description")
        .eq("is_active", true),
      db
        .from("credit_transactions")
        .select("id, amount, type, reason, reference_id, balance_after, created_at")
        .eq("profile_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

  if (
    walletResult.error ||
    packsResult.error ||
    productsResult.error ||
    transactionsResult.error
  ) {
    return (
      <main className="min-h-screen bg-canvas p-6">
        <p className="text-body text-muted" role="alert">
          Could not load your wallet.
        </p>
      </main>
    );
  }

  const transactions = transactionsResult.data ?? [];
  const paymentIds = transactions.flatMap((transaction) =>
    transaction.reason === "pack_purchase" && transaction.reference_id
      ? [transaction.reference_id]
      : [],
  );
  const paymentResult = paymentIds.length
    ? await db
        .from("payments")
        .select("id, method, pack_id")
        .in("id", [...new Set(paymentIds)])
    : { data: [], error: null };

  if (paymentResult.error) {
    return (
      <main className="min-h-screen bg-canvas p-6">
        <p className="text-body text-muted" role="alert">
          Could not load your wallet.
        </p>
      </main>
    );
  }

  const payments = paymentResult.data ?? [];
  const packIds = [...new Set(payments.map((payment) => payment.pack_id))];
  const purchasedPacksResult = packIds.length
    ? await db.from("credit_packs").select("id, credits").in("id", packIds)
    : { data: [], error: null };

  if (purchasedPacksResult.error) {
    return (
      <main className="min-h-screen bg-canvas p-6">
        <p className="text-body text-muted" role="alert">
          Could not load your wallet.
        </p>
      </main>
    );
  }

  const paymentById = new Map(payments.map((payment) => [payment.id, payment]));
  const creditsByPackId = new Map(
    (purchasedPacksResult.data ?? []).map((pack) => [pack.id, pack.credits]),
  );
  const activities = transactions.map((transaction) => {
    let label = transaction.type.replaceAll("_", " ");
    if (transaction.reason === "portfolio_spotlight") {
      label = "Portfolio spotlight";
    } else if (transaction.reason === "priority_introduction") {
      label = "Priority introduction";
    } else if (transaction.reason === "welcome_bonus") {
      label = "Welcome credits";
    } else if (transaction.reason === "pack_purchase") {
      const payment = transaction.reference_id
        ? paymentById.get(transaction.reference_id)
        : undefined;
      const credits = payment
        ? creditsByPackId.get(payment.pack_id)
        : undefined;
      const packLabel =
        credits === undefined
          ? "Credit pack"
          : `${numberFormatter.format(credits)}-credit pack`;
      label = `${packLabel} · ${payment?.method?.toUpperCase() ?? "PAYMENT"}`;
    }

    const amount =
      transaction.amount < 0
        ? `−${numberFormatter.format(Math.abs(transaction.amount))}`
        : `+${numberFormatter.format(transaction.amount)}`;

    return {
      ...transaction,
      label,
      amount,
      date: transaction.created_at
        ? dateFormatter.format(new Date(transaction.created_at))
        : "Date unavailable",
    };
  });

  return (
    <main className="min-h-screen bg-canvas px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="space-y-2">
          <h1 className="text-h1 text-ink">
            A little momentum for your next move.
          </h1>
          <p className="text-body text-muted">
            Credits unlock optional visibility tools. Networking and applying
            are always free.
          </p>
        </header>

        <div className="grid gap-6 lg:grid-cols-2">
          <WalletBalance balance={walletResult.data?.balance ?? 0} />
          <CheckoutDialog products={productsResult.data ?? []} />
        </div>

        <section className="space-y-4" id="top-up">
          <div>
            <h2 className="text-title font-semibold text-ink">
              Top up your credits
            </h2>
          </div>
          <CheckoutDialog packs={packsResult.data ?? []} />
        </section>

        <Card className="gap-4 p-6">
          <h2 className="text-title font-semibold text-ink">Recent activity</h2>
          {activities.length === 0 ? (
            <p className="text-body text-muted">No activity yet</p>
          ) : (
            <ul className="divide-y divide-line">
              {activities.map((activity) => (
                <li
                  className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                  key={activity.id}
                >
                  <div className="min-w-0">
                    <p className="truncate text-body font-medium text-ink">
                      {activity.label}
                    </p>
                    <p className="text-meta text-muted">{activity.date}</p>
                  </div>
                  <p className="shrink-0 text-body font-medium text-ink">
                    {activity.amount}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </main>
  );
}
