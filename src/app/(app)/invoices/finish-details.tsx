"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, NativeSelect } from "@/components/form";
import { gstinState, isValidGSTIN, STATES } from "@/lib/gst";
import { saveInvoiceDetails } from "./actions";

/** What the workspace has saved today, as the invoice form sees it. */
export interface SellerDetails {
  name: string;
  legalName: string;
  pan: string;
  addressLine1: string;
  city: string;
  pincode: string;
  stateCode: string;
  gstRegistered: boolean;
  gstin: string;
  /** True when a bank account or UPI ID is already saved. */
  hasPayout: boolean;
}

const settingsHref = (page: "business" | "invoicing", returnTo: string) => `/settings/${page}?next=${encodeURIComponent(returnTo)}`;

/**
 * "Finish your invoice details": the seller details a first invoice is missing,
 * filled in right here. Saving updates Settings and keeps the invoice as typed.
 */
export function FinishDetails({
  problems,
  details,
  canEdit,
  returnTo,
}: {
  problems: string[];
  details: SellerDetails;
  canEdit: boolean;
  returnTo: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(true);
  const [v, setV] = useState({
    legalName: details.legalName || details.name,
    pan: details.pan,
    addressLine1: details.addressLine1,
    city: details.city,
    pincode: details.pincode,
    stateCode: details.stateCode,
    gstin: details.gstin,
    bankAccountName: "",
    bankAccountNumber: "",
    bankIfsc: "",
    upiId: "",
  });
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((s) => ({ ...s, [k]: val }));
  const askGstin = details.gstRegistered && !details.gstin;
  const askPayout = !details.hasPayout;
  const gstinOk = !v.gstin || isValidGSTIN(v.gstin);

  if (problems.length === 0) {
    if (!askPayout) return null;
    // Not a blocker: the invoice can go out, but the brand needs a way to pay.
    return (
      <div className="bg-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-sm">
        <div className="min-w-0">
          <div className="font-semibold">Add how brands pay you</div>
          <p className="text-muted-foreground text-xs">Bank account or UPI ID, printed on the invoice and on the brand link.</p>
        </div>
        {canEdit && (
          <Button variant="outline" size="sm" render={<Link href={settingsHref("invoicing", returnTo)} />}>
            Add payment details <ArrowRight />
          </Button>
        )}
      </div>
    );
  }

  if (!canEdit) {
    return (
      <div className="border-due/40 bg-due/[0.08] rounded-2xl border p-4 text-sm">
        <div className="text-due-ink font-semibold">Before this can be issued</div>
        <ul className="text-muted-foreground mt-1.5 list-disc space-y-1 pl-5">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <p className="text-muted-foreground mt-2 text-xs">Ask the workspace owner to add these. You can still save a draft.</p>
      </div>
    );
  }

  function save() {
    if (!v.legalName.trim()) return toast.error("Add your legal name");
    if (!v.addressLine1.trim()) return toast.error("Add your address");
    if (!v.stateCode) return toast.error("Pick your state");
    if (askGstin && !v.gstin) return toast.error("Add your GSTIN");
    start(async () => {
      const res = await saveInvoiceDetails({
        legalName: v.legalName,
        pan: v.pan || null,
        addressLine1: v.addressLine1,
        city: v.city || null,
        pincode: v.pincode || null,
        stateCode: v.stateCode,
        gstin: askGstin ? v.gstin : undefined,
        bank: askPayout
          ? {
              bankAccountName: v.bankAccountName || null,
              bankAccountNumber: v.bankAccountNumber || null,
              bankIfsc: v.bankIfsc || null,
              upiId: v.upiId || null,
            }
          : undefined,
      });
      if (!res.ok) return void toast.error(res.error, { duration: 8000 });
      toast.success("Saved. Your invoice is ready to issue.");
      router.refresh();
    });
  }

  return (
    <section className="border-due/50 bg-card overflow-hidden rounded-2xl border-[1.5px]" aria-labelledby="finish-title">
      <div className="bg-due/[0.1] flex flex-wrap items-start justify-between gap-3 px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <h2 id="finish-title" className="text-due-ink text-[0.9375rem] font-semibold tracking-tight">
            Finish your invoice details
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs leading-relaxed">
            A GST invoice must show who it&apos;s from. Add these once; they&apos;re saved to Settings for every invoice after this.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="finish-body">
          {open ? "Hide" : "Show"}
        </Button>
      </div>
      {open && (
        <form
          id="finish-body"
          className="space-y-5 px-5 py-5 sm:px-6"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Legal name" htmlFor="fd-ln" hint="Your name as on PAN, or your firm's name.">
              <Input id="fd-ln" value={v.legalName} onChange={(e) => set("legalName", e.target.value)} autoComplete="name" />
            </Field>
            <Field label="PAN" htmlFor="fd-pan" optional hint="Brands need it to deduct TDS.">
              <Input id="fd-pan" value={v.pan} maxLength={10} onChange={(e) => set("pan", e.target.value.toUpperCase())} className="font-mono uppercase" placeholder="ABCDE1234F" />
            </Field>
            <Field label="Address" htmlFor="fd-a1" className="sm:col-span-2">
              <Input id="fd-a1" value={v.addressLine1} onChange={(e) => set("addressLine1", e.target.value)} placeholder="Flat, building, street, area" autoComplete="street-address" />
            </Field>
            <Field label="City" htmlFor="fd-city">
              <Input id="fd-city" value={v.city} onChange={(e) => set("city", e.target.value)} autoComplete="address-level2" />
            </Field>
            <Field label="PIN code" htmlFor="fd-pin">
              <Input id="fd-pin" inputMode="numeric" value={v.pincode} onChange={(e) => set("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))} className="figure" autoComplete="postal-code" />
            </Field>
            <Field label="State" htmlFor="fd-st" hint="Decides CGST + SGST or IGST.">
              <NativeSelect id="fd-st" value={v.stateCode} onChange={(e) => set("stateCode", e.target.value)}>
                <option value="">Select…</option>
                {STATES.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            {askGstin && (
              <Field label="GSTIN" htmlFor="fd-gst" error={gstinOk ? null : "That GSTIN doesn't check out"}>
                <Input
                  id="fd-gst"
                  value={v.gstin}
                  maxLength={15}
                  aria-invalid={!gstinOk || undefined}
                  onChange={(e) => {
                    const g = e.target.value.toUpperCase().replace(/\s/g, "");
                    const st = isValidGSTIN(g) ? gstinState(g) : null;
                    setV((s) => ({ ...s, gstin: g, stateCode: st && STATES.some((x) => x.code === st) ? st : s.stateCode }));
                  }}
                  className="font-mono uppercase"
                />
              </Field>
            )}
          </div>

          {askPayout && (
            <div className="space-y-4 border-t pt-5">
              <div>
                <div className="text-sm font-semibold">How brands pay you</div>
                <p className="text-muted-foreground text-xs">Optional, but brands pay faster when it&apos;s on the invoice. Add a bank account, a UPI ID, or both.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Account holder" htmlFor="fd-ah" optional>
                  <Input id="fd-ah" value={v.bankAccountName} onChange={(e) => set("bankAccountName", e.target.value)} />
                </Field>
                <Field label="Account number" htmlFor="fd-an" optional>
                  <Input id="fd-an" inputMode="numeric" value={v.bankAccountNumber} onChange={(e) => set("bankAccountNumber", e.target.value.replace(/[^\d\s]/g, ""))} className="figure" />
                </Field>
                <Field label="IFSC" htmlFor="fd-ifsc" optional>
                  <Input id="fd-ifsc" value={v.bankIfsc} maxLength={11} onChange={(e) => set("bankIfsc", e.target.value.toUpperCase())} className="font-mono uppercase" placeholder="HDFC0001234" />
                </Field>
                <Field label="UPI ID" htmlFor="fd-upi" optional>
                  <Input id="fd-upi" value={v.upiId} onChange={(e) => set("upiId", e.target.value)} placeholder="name@okhdfcbank" />
                </Field>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted-foreground text-xs">
              Prefer the full form?{" "}
              <Link href={settingsHref("business", returnTo)} className="text-foreground font-semibold underline underline-offset-2">
                Business settings
              </Link>{" "}
              or{" "}
              <Link href={settingsHref("invoicing", returnTo)} className="text-foreground font-semibold underline underline-offset-2">
                payment details
              </Link>
              . We&apos;ll bring you back here.
            </p>
            <Button type="submit" disabled={pending || !gstinOk}>
              {pending ? <Loader2 className="animate-spin" /> : <Check />} Save details
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
