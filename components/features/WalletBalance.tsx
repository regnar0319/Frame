import { Card } from "@/components/ui/card";

type WalletBalanceProps = {
  balance: number;
};

const balanceFormatter = new Intl.NumberFormat("en-IN");

export default function WalletBalance({ balance }: WalletBalanceProps) {
  const formattedBalance = Number.isFinite(balance)
    ? balanceFormatter.format(balance)
    : "—";

  return (
    <Card className="min-h-44 justify-between gap-4 border-ink bg-ink p-6 text-card">
      <p className="text-eyebrow font-medium uppercase opacity-70">
        Your available balance
      </p>
      <div>
        <p
          aria-label={`Available balance: ${formattedBalance} credits`}
          className="text-6xl font-semibold"
        >
          {formattedBalance}
        </p>
        <p className="mt-1 text-eyebrow font-medium uppercase opacity-70">
          Crewline credits
        </p>
      </div>
      <p className="text-meta opacity-70">
        No expiry · Not redeemable for cash
      </p>
    </Card>
  );
}
