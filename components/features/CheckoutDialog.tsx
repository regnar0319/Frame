"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PackCard from "@/components/features/PackCard";

type Pack = {
  id: number;
  credits: number;
  price_paise: number;
  tagline: string | null;
};

type Product = {
  code: string;
  cost: number;
  description: string;
};

type CheckoutDialogProps = {
  packs?: Pack[];
  products?: Product[];
};

type PaymentMethod = "upi" | "card";

type ApiResponse<T> = {
  data: T | null;
  error: { message: string } | null;
};

const rupeeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const creditFormatter = new Intl.NumberFormat("en-IN");

export default function CheckoutDialog({
  packs = [],
  products = [],
}: CheckoutDialogProps) {
  const router = useRouter();
  const [selectedPack, setSelectedPack] = useState<Pack | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("upi");
  const [checkoutState, setCheckoutState] = useState<
    "idle" | "paying" | "success"
  >("idle");
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [newBalance, setNewBalance] = useState<number | null>(null);
  const [spending, setSpending] = useState(false);
  const [spendError, setSpendError] = useState<string | null>(null);

  async function spendSpotlight() {
    setSpending(true);
    setSpendError(null);
    try {
      const response = await fetch("/api/v1/wallet/spend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product: "portfolio_spotlight" }),
      });
      const result =
        (await response.json()) as ApiResponse<{ balance: number }>;

      if (!response.ok || result.error || !result.data) {
        setSpendError(result.error?.message ?? "Could not spend credits.");
        return;
      }

      router.refresh();
    } catch {
      setSpendError("Could not spend credits. Please try again.");
    } finally {
      setSpending(false);
    }
  }

  async function completeCheckout() {
    if (!selectedPack) {
      return;
    }

    setCheckoutState("paying");
    setCheckoutError(null);
    try {
      const response = await fetch("/api/v1/wallet/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packId: selectedPack.id,
          method: paymentMethod,
        }),
      });
      const result =
        (await response.json()) as ApiResponse<{ balance: number }>;

      if (!response.ok || result.error || !result.data) {
        const message = result.error?.message;
        setCheckoutError(
          message === "Simulated payments are disabled"
            ? "Simulated payments are disabled. Set ALLOW_SIMULATED_PAYMENTS=true in .env.local."
            : message ?? "Could not complete the payment.",
        );
        setCheckoutState("idle");
        return;
      }

      setNewBalance(result.data.balance);
      setCheckoutState("success");
    } catch {
      setCheckoutError("Could not complete the payment. Please try again.");
      setCheckoutState("idle");
    }
  }

  function handleDialogOpenChange(open: boolean) {
    if (open || checkoutState === "paying") {
      return;
    }

    if (checkoutState === "success") {
      router.refresh();
    }
    setSelectedPack(null);
    setCheckoutState("idle");
    setCheckoutError(null);
    setNewBalance(null);
    setPaymentMethod("upi");
  }

  return (
    <>
      {products.length > 0 && (
        <Card className="gap-5 p-6">
          <div className="space-y-2">
            <h2 className="text-title font-semibold text-ink">
              Put your work in the spotlight.
            </h2>
            <div className="space-y-4">
              {products.map((product) => (
                <div
                  className="flex items-start justify-between gap-4 border-t border-line pt-4"
                  key={product.code}
                >
                  <div className="space-y-1">
                    <p className="text-meta font-medium text-ink">
                      {product.code === "portfolio_spotlight"
                        ? "Portfolio spotlight"
                        : "Priority introduction"}
                    </p>
                    <p className="text-body text-muted">
                      {creditFormatter.format(product.cost)} credits ·{" "}
                      {product.description}
                    </p>
                  </div>
                  {product.code === "portfolio_spotlight" && (
                    <Button
                      disabled={spending}
                      onClick={spendSpotlight}
                      type="button"
                      variant="secondary"
                    >
                      {spending ? "Using…" : "Use"}
                    </Button>
                  )}
                </div>
              ))}
            </div>
            {spendError && (
              <p className="text-meta text-ink" role="alert">
                {spendError}
              </p>
            )}
          </div>
          <p className="text-meta text-muted">
            Credits never influence hiring rankings or guarantee work.
          </p>
        </Card>
      )}

      {packs.length > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {packs.map((pack) => (
              <PackCard
                key={pack.id}
                onSelect={() => {
                  setSelectedPack(pack);
                  setCheckoutState("idle");
                  setCheckoutError(null);
                  setNewBalance(null);
                }}
                pack={pack}
              />
            ))}
          </div>
          <p className="mt-4 text-meta text-muted">
            Prices include GST. Secure checkout supports UPI, cards and net
            banking.
          </p>
          <Dialog
            onOpenChange={handleDialogOpenChange}
            open={selectedPack !== null}
          >
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Complete your purchase</DialogTitle>
                <DialogDescription>
                  {selectedPack
                    ? `${creditFormatter.format(selectedPack.credits)} credits · ${rupeeFormatter.format(selectedPack.price_paise / 100)} incl. GST`
                    : ""}
                </DialogDescription>
              </DialogHeader>
              <p className="rounded-control bg-pill p-3 text-meta text-ink">
                Demo checkout: no real payment is made
              </p>

              {checkoutState === "success" ? (
                <div className="space-y-2" role="status">
                  <p className="text-title font-semibold text-ink">
                    Credits added
                  </p>
                  <p className="text-body text-muted">
                    Your new balance is{" "}
                    {newBalance === null
                      ? "—"
                      : creditFormatter.format(newBalance)}{" "}
                    credits.
                  </p>
                </div>
              ) : (
                <>
                  <Tabs
                    onValueChange={(value) => {
                      if (value === "upi" || value === "card") {
                        setPaymentMethod(value);
                      }
                    }}
                    value={paymentMethod}
                  >
                    <TabsList aria-label="Payment method">
                      <TabsTrigger value="upi">UPI</TabsTrigger>
                      <TabsTrigger value="card">Card</TabsTrigger>
                    </TabsList>
                    <TabsContent className="space-y-3 pt-2" value="upi">
                      <label
                        className="block space-y-1 text-meta font-medium text-ink"
                        htmlFor="checkout-upi-id"
                      >
                        UPI ID
                        <Input
                          autoComplete="off"
                          id="checkout-upi-id"
                          placeholder="name@bank"
                          type="text"
                        />
                      </label>
                    </TabsContent>
                    <TabsContent className="space-y-3 pt-2" value="card">
                      <label
                        className="block space-y-1 text-meta font-medium text-ink"
                        htmlFor="checkout-card-number"
                      >
                        Card number
                        <Input
                          autoComplete="off"
                          id="checkout-card-number"
                          inputMode="numeric"
                          placeholder="Card number"
                          type="text"
                        />
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        <label
                          className="block space-y-1 text-meta font-medium text-ink"
                          htmlFor="checkout-card-expiry"
                        >
                          Expiry
                          <Input
                            autoComplete="off"
                            id="checkout-card-expiry"
                            placeholder="MM/YY"
                            type="text"
                          />
                        </label>
                        <label
                          className="block space-y-1 text-meta font-medium text-ink"
                          htmlFor="checkout-card-cvc"
                        >
                          CVC
                          <Input
                            autoComplete="off"
                            id="checkout-card-cvc"
                            inputMode="numeric"
                            placeholder="CVC"
                            type="password"
                          />
                        </label>
                      </div>
                    </TabsContent>
                  </Tabs>
                  <p className="text-meta text-muted">
                    Payment details are not saved or sent by this demo.
                  </p>
                  {checkoutError && (
                    <p className="text-meta text-ink" role="alert">
                      {checkoutError}
                    </p>
                  )}
                  <Button
                    className="w-full"
                    disabled={checkoutState === "paying" || !selectedPack}
                    onClick={completeCheckout}
                    type="button"
                  >
                    {checkoutState === "paying"
                      ? "Paying…"
                      : `Pay ${selectedPack ? rupeeFormatter.format(selectedPack.price_paise / 100) : ""}`}
                  </Button>
                </>
              )}
            </DialogContent>
          </Dialog>
        </>
      )}
    </>
  );
}
