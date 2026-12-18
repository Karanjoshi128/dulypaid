"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileCheck2, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DateInput, Field, MoneyInput, NativeSelect, PercentInput } from "@/components/form";
import { addDays, diffDays, formatDay } from "@/lib/dates";
import { invoiceTotals } from "@/lib/finance";
import { OUTSIDE_INDIA, STATES, stateName, supplyTypeFor, SUPPLY_LABEL, type SupplyType } from "@/lib/gst";
import { formatINR, formatPercent } from "@/lib/money";
import { cn } from "@/lib/utils";
import { saveInvoice } from "./actions";
import { FinishDetails, type SellerDetails } from "./finish-details";

export interface InvoiceBrand {
  id: string;
  name: string;
  kind: string;
  stateCode: string | null;
  gstin: string | null;
}

export interface InvoiceLine {
  key: number;
  description: string;
  sac: string;
  quantity: number;
  rate: number | null;
}

export interface InvoiceFormValues {
  id?: string;
  dealId: string | null;
  dealTitle: string | null;
  brandId: string;
  issueOn: string;
  dueOn: string | null;
  supplyType: "AUTO" | SupplyType;
  gstBps: number;
  tdsBps: number;
  items: InvoiceLine[];
  notes: string;
  dueHint?: string;
}

let k = 1000;

export function InvoiceForm({
  initial,
  brands,
  workspace,
  problems,
  seller,
}: {
  initial: InvoiceFormValues;
  brands: InvoiceBrand[];
  workspace: { gstRegistered: boolean; stateCode: string | null; sacCode: string };
  problems: string[];
  /** For the inline "Finish your invoice details" step. */
  seller: { details: SellerDetails; canEdit: boolean; returnTo: string };
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [brandState, setBrandState] = useState("");
  const [pending, start] = useTransition();
  const set = <K extends keyof InvoiceFormValues>(key: K, val: InvoiceFormValues[K]) => setV((s) => ({ ...s, [key]: val }));
  const brand = brands.find((b) => b.id === v.brandId);
  const needsState = Boolean(brand && !brand.stateCode && workspace.gstRegistered);
  const autoSupply = supplyTypeFor(workspace.gstRegistered, workspace.stateCode, brand?.stateCode ?? (brandState || null));
  const supply: SupplyType = v.supplyType === "AUTO" ? autoSupply : v.supplyType;
  const taxable = v.items.reduce((s, i) => s + (i.rate ?? 0) * i.quantity, 0);
  const t = useMemo(() => invoiceTotals(taxable, v.gstBps, supply, v.tdsBps), [taxable, v.gstBps, supply, v.tdsBps]);
  const gst = supply === "INTRA" || supply === "INTER";
  const termDays = v.dueOn ? diffDays(v.dueOn, v.issueOn) : null;

  function updateLine(key: number, patch: Partial<InvoiceLine>) {
    setV((s) => ({ ...s, items: s.items.map((i) => (i.key === key ? { ...i, ...patch } : i)) }));
  }

  function submit(issue: boolean) {
    if (!v.brandId) return toast.error("Pick who the invoice is for");
    if (v.items.some((i) => !i.description.trim() || i.rate === null)) return toast.error("Each line needs a description and an amount");
    if (issue && needsState && !brandState && v.supplyType === "AUTO") return toast.error("Pick the brand's state for the place of supply");
    start(async () => {
      const res = await saveInvoice({
        id: v.id,
        dealId: v.dealId,
        brandId: v.brandId,
        brandStateCode: needsState && brandState ? brandState : undefined,
        issueOn: v.issueOn,
        dueOn: v.dueOn,
        supplyType: v.supplyType,
        gstBps: v.gstBps,
        tdsBps: v.tdsBps,
        items: v.items.map((i) => ({ description: i.description, sac: i.sac || null, quantity: i.quantity, rate: i.rate ?? 0 })),
        notes: v.notes || null,
        issue,
      });
      if (!res.ok) return void toast.error(res.error, { duration: 8000 });
      toast.success(issue ? `Invoice ${res.data.number} issued` : "Draft saved");
      router.push(`/invoices/${res.data.id}`);
      router.refresh();
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
      <div className="min-w-0 space-y-6">
        <FinishDetails problems={problems} details={seller.details} canEdit={seller.canEdit} returnTo={seller.returnTo} />

        <section className="bg-card rounded-2xl border p-5 sm:p-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Bill to"
              htmlFor="ib"
              hint={
                brand
                  ? brand.stateCode
                    ? `${stateName(brand.stateCode)}${brand.gstin ? ` · ${brand.gstin}` : " · no GSTIN"}`
                    : "No state saved for this brand yet."
                  : undefined
              }
            >
              <NativeSelect id="ib" value={v.brandId} onChange={(e) => set("brandId", e.target.value)}>
                <option value="">Select…</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                    {b.kind === "AGENCY" ? " (agency)" : ""}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            {needsState && (
              <Field label={`${brand!.name}'s state`} htmlFor="ibs" hint="Place of supply: decides CGST+SGST or IGST. Saved to the brand.">
                <NativeSelect id="ibs" value={brandState} onChange={(e) => setBrandState(e.target.value)}>
                  <option value="">Select…</option>
                  {STATES.map((st) => (
                    <option key={st.code} value={st.code}>
                      {st.name}
                    </option>
                  ))}
                  <option value={OUTSIDE_INDIA}>Outside India (export)</option>
                </NativeSelect>
              </Field>
            )}
            <Field label="Campaign" hint={v.dealTitle ? "Linked to this deal" : "Not linked to a deal"}>
              <div className="bg-muted/50 flex h-9 items-center truncate rounded-lg border px-3 text-sm">{v.dealTitle ?? "-"}</div>
            </Field>
            <Field label="Invoice date" htmlFor="iid">
              <DateInput id="iid" value={v.issueOn} onChange={(d) => d && set("issueOn", d)} />
            </Field>
            <Field label="Due date" htmlFor="idd" hint={v.dueHint ?? (termDays !== null ? `${termDays} days after the invoice date` : undefined)}>
              <DateInput id="idd" value={v.dueOn} min={v.issueOn} onChange={(d) => set("dueOn", d)} />
              <div className="flex flex-wrap gap-1 pt-1">
                {[15, 30, 45, 60].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setV((s) => ({ ...s, dueOn: addDays(s.issueOn, d), dueHint: undefined }))}
                    className={cn(
                      "h-7 rounded-full border-[1.5px] px-2.5 text-[0.6875rem] font-bold transition-colors",
                      termDays === d ? "border-foreground bg-foreground text-background" : "bg-card hover:bg-accent",
                    )}
                  >
                    +{d}d
                  </button>
                ))}
              </div>
            </Field>
          </div>
        </section>

        <section className="bg-card rounded-2xl border p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[0.9375rem] font-semibold tracking-tight">Line items</h2>
              <p className="text-muted-foreground text-xs">Amounts exclude GST. SAC {workspace.sacCode} covers advertising and promotion.</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setV((s) => ({ ...s, items: [...s.items, { key: k++, description: "", sac: workspace.sacCode, quantity: 1, rate: null }] }))}
            >
              <Plus /> Line
            </Button>
          </div>
          {/* Sized by the list's width: beside the totals panel a 1024px screen leaves ~420px. */}
          <ul className="@container space-y-3">
            {v.items.map((it, idx) => (
              <li key={it.key} className="bg-muted/30 grid grid-cols-[1fr_5rem] gap-3 rounded-xl border p-3 @xl:grid-cols-[1fr_6rem_4.5rem_9rem_auto] @xl:items-end">
                <Field label="Description" htmlFor={`d${it.key}`} className="col-span-2 @xl:col-span-1">
                  <Input id={`d${it.key}`} value={it.description} onChange={(e) => updateLine(it.key, { description: e.target.value })} placeholder="Instagram Reel + 2 Stories" />
                </Field>
                <Field label="SAC" htmlFor={`s${it.key}`}>
                  <Input id={`s${it.key}`} value={it.sac} onChange={(e) => updateLine(it.key, { sac: e.target.value.replace(/\D/g, "").slice(0, 8) })} className="figure" />
                </Field>
                <Field label="Qty" htmlFor={`q${it.key}`}>
                  <Input
                    id={`q${it.key}`}
                    inputMode="numeric"
                    value={String(it.quantity)}
                    onChange={(e) => updateLine(it.key, { quantity: Math.max(1, Math.min(9999, Number(e.target.value.replace(/\D/g, "")) || 1)) })}
                    className="figure"
                  />
                </Field>
                <Field label="Rate" htmlFor={`r${it.key}`} className="col-span-2 @xl:col-span-1">
                  <MoneyInput id={`r${it.key}`} value={it.rate} onChange={(p) => updateLine(it.key, { rate: p })} />
                </Field>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={v.items.length === 1}
                  aria-label={`Remove line ${idx + 1}`}
                  onClick={() => setV((s) => ({ ...s, items: s.items.filter((x) => x.key !== it.key) }))}
                  className="col-span-2 w-full @xl:col-span-1 @xl:w-9"
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-card @container rounded-2xl border p-5 sm:p-6">
          <div className="grid gap-5 @lg:grid-cols-3">
            <Field label="GST" htmlFor="isup" className="@lg:col-span-1">
              <NativeSelect
                id="isup"
                value={v.supplyType}
                disabled={!workspace.gstRegistered}
                onChange={(e) => set("supplyType", e.target.value as InvoiceFormValues["supplyType"])}
              >
                <option value="AUTO">Automatic: {SUPPLY_LABEL[autoSupply]}</option>
                <option value="INTRA">{SUPPLY_LABEL.INTRA}</option>
                <option value="INTER">{SUPPLY_LABEL.INTER}</option>
                <option value="EXPORT">{SUPPLY_LABEL.EXPORT}</option>
                <option value="NONE">{SUPPLY_LABEL.NONE}</option>
              </NativeSelect>
            </Field>
            <Field label="GST rate" htmlFor="igst">
              <PercentInput id="igst" bps={v.gstBps} onChange={(b) => set("gstBps", b)} max={40} disabled={!gst} />
            </Field>
            <Field label="TDS the brand deducts" htmlFor="itds">
              <PercentInput id="itds" bps={v.tdsBps} onChange={(b) => set("tdsBps", b)} max={30} />
            </Field>
          </div>
          <Field label="Notes on the invoice" htmlFor="inotes" optional className="mt-5">
            <Textarea id="inotes" rows={3} value={v.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Thank you for the collaboration. Kindly share the TDS certificate once deposited." />
          </Field>
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20">
        <div className="bg-card overflow-hidden rounded-[22px] border-[1.5px]">
          <div className="py-5 pr-5 pl-10">
            <div className="label-caps">Invoice total</div>
            <dl className="mt-3 space-y-1.5 text-sm">
              <Row k="Taxable value" v={formatINR(taxable, { paise: true })} />
              {supply === "INTRA" && (
                <>
                  <Row k={`CGST ${formatPercent(v.gstBps / 2)}`} v={formatINR(t.cgst, { paise: true })} />
                  <Row k={`SGST ${formatPercent(v.gstBps / 2)}`} v={formatINR(t.sgst, { paise: true })} />
                </>
              )}
              {supply === "INTER" && <Row k={`IGST ${formatPercent(v.gstBps)}`} v={formatINR(t.igst, { paise: true })} />}
              {supply === "EXPORT" && <Row k="IGST (LUT)" v="₹0.00" />}
              <div className="border-foreground/15 flex items-baseline justify-between border-t pt-2.5">
                <dt className="font-semibold">Total</dt>
                <dd className="figure double-rule text-lg font-semibold">{formatINR(t.total, { paise: true })}</dd>
              </div>
            </dl>
          </div>
          {t.tdsExpected > 0 && (
            <dl className="bg-muted/45 border-t py-3 pr-5 pl-10 text-sm">
              <Row k={`TDS expected · ${formatPercent(v.tdsBps)}`} v={formatINR(-t.tdsExpected, { paise: true })} neg />
            </dl>
          )}
          <div className="bg-foreground text-background flex items-center justify-between py-3.5 pr-5 pl-10">
            <span className="text-sm font-medium">Expected in bank</span>
            <span className="figure font-semibold">{formatINR(t.bankCredit, { paise: true })}</span>
          </div>
          {v.dueOn && <p className="text-muted-foreground border-t py-2.5 pr-5 pl-10 text-xs">Due {formatDay(v.dueOn)}</p>}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" disabled={pending} onClick={() => submit(false)}>
            <Save /> Save draft
          </Button>
          <Button disabled={pending || problems.length > 0} onClick={() => submit(true)}>
            {pending ? <Loader2 className="animate-spin" /> : <FileCheck2 />} Issue
          </Button>
        </div>
        {problems.length > 0 && (
          <p className="text-due-ink text-xs font-semibold leading-relaxed">Finish your invoice details to issue it. You can save a draft now.</p>
        )}
        <p className="text-muted-foreground text-xs leading-relaxed">
          Issuing gives it the next number in your series and locks it, as GST rules require. Drafts stay editable.
        </p>
      </aside>
    </div>
  );
}

function Row({ k, v, neg }: { k: string; v: string; neg?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className={cn("figure", neg && "text-late-ink")}>{v}</dd>
    </div>
  );
}
