"use client";

import { useState, useTransition } from "react";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/form";
import { formatINR } from "@/lib/money";
import { cancelPlan, confirmCheckout, startCheckout } from "./actions";

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: unknown) => void) => void };
  }
}

export function UpgradePanel({ prices, features }: { prices: { monthly: number; yearly: number }; features: string[] }) {
  const router = useRouter();
  const [interval, setInterval] = useState<"monthly" | "yearly">("yearly");
  const [pending, start] = useTransition();
  const [loaded, setLoaded] = useState(false);
  const saving = prices.monthly * 12 - prices.yearly;

  function upgrade() {
    start(async () => {
      const res = await startCheckout(interval);
      if (!res.ok) return void toast.error(res.error);
      if (!window.Razorpay) return void toast.error("Checkout didn't load. Check your connection and try again.");
      const rzp = new window.Razorpay({
        key: res.data.keyId,
        subscription_id: res.data.subscriptionId,
        name: res.data.name,
        description: res.data.description,
        prefill: res.data.prefill,
        theme: { color: "#17140f" },
        handler: async (r: { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string }) => {
          const done = await confirmCheckout(r);
          if (!done.ok) return void toast.error(done.error);
          toast.success("Welcome to Pro");
          router.refresh();
        },
      });
      rzp.on("payment.failed", () => toast.error("The payment didn't go through. Nothing was charged."));
      rzp.open();
    });
  }

  return (
    <div className="space-y-5">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" onLoad={() => setLoaded(true)} />
      <SegmentedControl
        value={interval}
        onChange={setInterval}
        options={[
          { value: "monthly", label: "Monthly" },
          { value: "yearly", label: `Yearly · save ${formatINR(saving)}` },
        ]}
      />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-4xl font-semibold tracking-tight">{formatINR(interval === "yearly" ? prices.yearly : prices.monthly)}</span>
          <span className="text-muted-foreground ml-1 text-sm">/ {interval === "yearly" ? "year" : "month"} + GST</span>
        </div>
        <Button size="lg" onClick={upgrade} disabled={pending || !loaded}>
          {pending && <Loader2 className="animate-spin" />}
          Upgrade to Pro
        </Button>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2 text-sm">
            <Check className="text-paid mt-0.5 size-4 shrink-0" />
            {f}
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground text-xs">Payments by UPI, card or netbanking through Razorpay. Cancel any time; Pro stays on until the end of the period you paid for.</p>
    </div>
  );
}

export function CancelPlanButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="outline"
      disabled={pending}
      onClick={() => {
        if (!confirm("Cancel Pro? You keep it until the end of this billing period.")) return;
        start(async () => {
          const res = await cancelPlan();
          if (!res.ok) return void toast.error(res.error);
          toast.success("Cancelled. Pro stays on until the period ends.");
          router.refresh();
        });
      }}
    >
      {pending && <Loader2 className="animate-spin" />}
      Cancel subscription
    </Button>
  );
}
