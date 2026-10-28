import type { Metadata } from "next";
import { StatusPill } from "@/components/bits";
import { can, pageCtx } from "@/lib/auth";
import { features } from "@/lib/env";
import { formatDay, instantToISO } from "@/lib/dates";
import { LIMITS, PRICES } from "@/lib/plans";
import { getPlan, planLabel } from "@/lib/server/plan";
import { Card } from "../settings-forms";
import { CancelPlanButton, UpgradePanel } from "./billing-client";
import { APP_NAME } from "@/lib/brand";

export const metadata: Metadata = { title: "Billing" };
export const dynamic = "force-dynamic";

const PRO_FEATURES = [
  "Unlimited deals and invoices",
  "Email invoices and payment nudges to brands",
  "Daily or weekly email digest",
  "Paste a brief, get a filled-in deal",
  "Contracts and files on every deal",
  "Your manager, editor and CA on the team",
  "Unlimited tracked affiliate links",
];

export default async function BillingSettings() {
  const ctx = await pageCtx();
  const ws = ctx.workspace;
  const state = getPlan(ws);
  const canAdmin = can(ctx.role, "admin");
  const free = LIMITS.FREE;

  if (!features.billing()) {
    return (
      <Card title="Early access" description="Billing isn't switched on yet.">
        <p className="text-sm leading-relaxed">
          Every feature is unlocked while {APP_NAME} is in early access. When paid plans start, you&apos;ll get notice by email
          before anything changes.
        </p>
        <div className="mt-4">
          <StatusPill tone="paid">All Pro features on</StatusPill>
        </div>
      </Card>
    );
  }

  return (
    <>
      <Card title="Your plan">
        <div className="flex flex-wrap items-center gap-3">
          <span className="headline text-3xl">{planLabel(state)}</span>
          {state.reason === "lapsed" && <StatusPill tone="late">Subscription ended</StatusPill>}
          {ws.cancelAtPeriodEnd && ws.currentPeriodEnd && state.plan === "PRO" && (
            <StatusPill tone="due">Ends {formatDay(instantToISO(ws.currentPeriodEnd))}</StatusPill>
          )}
          {state.reason === "comp" && ws.compUntil && <StatusPill tone="paid">Complimentary until {formatDay(instantToISO(ws.compUntil))}</StatusPill>}
        </div>
        {state.reason === "subscription" && ws.currentPeriodEnd && !ws.cancelAtPeriodEnd && (
          <p className="text-muted-foreground mt-2 text-sm">
            Renews on {formatDay(instantToISO(ws.currentPeriodEnd))}
            {ws.subscriptionStatus === "halted" ? ". The last payment failed: update your payment method from the Razorpay email." : "."}
          </p>
        )}
        {state.plan === "FREE" && (
          <p className="text-muted-foreground mt-2 text-sm">
            Free includes {free.activeDeals} open deals, {free.invoicesPerMonth} invoices a month, in-app reminders, the tax calendar, TDS tracking, your media kit and exports.
          </p>
        )}
        {state.reason === "subscription" && !ws.cancelAtPeriodEnd && canAdmin && (
          <div className="mt-4">
            <CancelPlanButton />
          </div>
        )}
      </Card>

      {(state.plan === "FREE" || ws.cancelAtPeriodEnd) && (
        <Card title="Pro" description="For creators who'd rather not chase payments in a spreadsheet.">
          {canAdmin ? (
            <UpgradePanel prices={PRICES} features={PRO_FEATURES} />
          ) : (
            <p className="text-muted-foreground text-sm">Ask the workspace owner to upgrade.</p>
          )}
        </Card>
      )}
    </>
  );
}
