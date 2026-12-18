"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronDown, Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { DateInput, Field, MoneyInput, NativeSelect, PercentInput, SegmentedControl } from "@/components/form";
import { BreakdownCard } from "@/components/breakdown-card";
import { PlatformIcon } from "@/components/platform-icons";
import { computeBreakdown, tdsBpsFor, TDS_PRESETS, tdsPreset } from "@/lib/finance";
import { OUTSIDE_INDIA, STATES, stateName, supplyTypeFor, SUPPLY_LABEL, type SupplyType } from "@/lib/gst";
import {
  DELIVERABLE_TYPE_LABEL,
  DELIVERABLE_TYPES,
  PLATFORM_LABEL,
  PLATFORMS,
  STAGE_LABEL,
  STAGES,
  type DeliverableTypeId,
  type PlatformId,
  type Stage,
} from "@/lib/labels";
import { cn } from "@/lib/utils";
import { saveDeal, type DealInput } from "./actions";
import { BriefImport, type ParsedBrief } from "./brief-import";

export interface BrandOption {
  id: string;
  name: string;
  stateCode: string | null;
}

interface DeliverableDraft {
  key: number;
  type: DeliverableTypeId;
  platform: PlatformId;
  quantity: number;
  title: string;
  draftDueOn: string | null;
  goLiveOn: string | null;
}

export interface DealFormValues {
  id?: string;
  brandName: string;
  title: string;
  stage: Stage;
  platforms: PlatformId[];
  amount: number | null;
  agencyFeeBps: number;
  agencyFeeMode: "DEDUCTED" | "PAID_BY_ME";
  agencyName: string;
  tdsPreset: string;
  tdsBps: number;
  gstBps: number;
  supplyType: "AUTO" | SupplyType;
  paymentTermsDays: number;
  termsFrom: "INVOICE" | "GO_LIVE";
  bookedOn: string;
  goLiveOn: string | null;
  isBarter: boolean;
  exclusivityUntil: string | null;
  usageRightsUntil: string | null;
  briefUrl: string;
  notes: string;
}

let nextKey = 1;

export function DealForm({
  initial,
  brands,
  workspace,
  aiEnabled,
}: {
  initial: DealFormValues;
  brands: BrandOption[];
  workspace: { gstRegistered: boolean; stateCode: string | null };
  aiEnabled: boolean;
}) {
  const router = useRouter();
  const [v, setV] = useState<DealFormValues>(initial);
  const [deliverables, setDeliverables] = useState<DeliverableDraft[]>([]);
  const [source, setSource] = useState<"MANUAL" | "AI">("MANUAL");
  const [newBrandState, setNewBrandState] = useState("");
  const [pending, start] = useTransition();
  const isNew = !v.id;
  const set = <K extends keyof DealFormValues>(k: K, val: DealFormValues[K]) => setV((s) => ({ ...s, [k]: val }));

  const matchedBrand = brands.find((b) => b.name.toLowerCase() === v.brandName.trim().toLowerCase());
  const isNewBrand = !matchedBrand && v.brandName.trim().length > 0;
  const autoSupply = supplyTypeFor(
    workspace.gstRegistered,
    workspace.stateCode,
    matchedBrand ? matchedBrand.stateCode : newBrandState || null,
  );
  const supply: SupplyType = v.supplyType === "AUTO" ? autoSupply : v.supplyType;
  const tdsBps = tdsBpsFor(v.tdsPreset, v.tdsBps);

  const breakdown = useMemo(
    () =>
      computeBreakdown({
        amount: v.amount ?? 0,
        agencyFeeBps: v.agencyFeeBps,
        agencyFeeMode: v.agencyFeeMode,
        tdsBps,
        gstBps: v.gstBps,
        supplyType: supply,
      }),
    [v.amount, v.agencyFeeBps, v.agencyFeeMode, tdsBps, v.gstBps, supply],
  );

  function applyBrief(p: ParsedBrief) {
    setSource("AI");
    setV((s) => ({
      ...s,
      brandName: p.brandName ?? s.brandName,
      title: p.campaignName ?? s.title,
      amount: p.feePaise ?? s.amount,
      platforms: p.platforms.length ? (p.platforms as PlatformId[]) : s.platforms,
      paymentTermsDays: p.paymentTermsDays ?? s.paymentTermsDays,
      goLiveOn: p.goLiveOn ?? s.goLiveOn,
      exclusivityUntil: p.exclusivityUntil ?? s.exclusivityUntil,
      usageRightsUntil: p.usageRightsUntil ?? s.usageRightsUntil,
      isBarter: p.isBarter ?? s.isBarter,
      notes: [s.notes, p.notes].filter(Boolean).join("\n\n"),
    }));
    if (p.deliverables.length) {
      setDeliverables(
        p.deliverables.map((d) => ({
          key: nextKey++,
          type: d.type as DeliverableTypeId,
          platform: d.platform as PlatformId,
          quantity: d.quantity,
          title: d.title ?? "",
          draftDueOn: d.draftDueOn,
          goLiveOn: d.goLiveOn,
        })),
      );
    }
  }

  function submit() {
    if (!v.brandName.trim()) return toast.error("Add the brand's name");
    if (!v.title.trim()) return toast.error("Give the campaign a name");
    if (v.amount === null) return toast.error("Enter the locked deal value (0 for barter)");
    const payload: DealInput = {
      id: v.id,
      brandId: matchedBrand?.id ?? null,
      brandName: v.brandName.trim(),
      brandStateCode: isNewBrand && newBrandState ? newBrandState : undefined,
      title: v.title,
      stage: v.stage,
      platforms: v.platforms,
      amount: v.amount,
      agencyFeeBps: v.agencyFeeBps,
      agencyFeeMode: v.agencyFeeMode,
      agencyName: v.agencyName || null,
      tdsPreset: v.tdsPreset,
      tdsBps,
      gstBps: v.gstBps,
      supplyType: v.supplyType,
      paymentTermsDays: v.paymentTermsDays,
      termsFrom: v.termsFrom,
      bookedOn: v.bookedOn,
      goLiveOn: v.goLiveOn,
      isBarter: v.isBarter,
      exclusivityUntil: v.exclusivityUntil,
      usageRightsUntil: v.usageRightsUntil,
      briefUrl: v.briefUrl || null,
      notes: v.notes || null,
      source,
      deliverables: isNew
        ? deliverables.map((d) => ({
            type: d.type,
            platform: d.platform,
            quantity: d.quantity,
            title: d.title || null,
            draftDueOn: d.draftDueOn,
            goLiveOn: d.goLiveOn,
          }))
        : undefined,
    };
    start(async () => {
      const res = await saveDeal(payload);
      if (!res.ok) return void toast.error(res.error);
      toast.success(isNew ? "Deal added" : "Deal saved");
      router.push(`/deals/${res.data.id}`);
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-start"
    >
      <div className="min-w-0 space-y-6">
        {isNew && aiEnabled && <BriefImport onParsed={applyBrief} />}

        <FormSection title="The deal" description="Who it's with and what it is.">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Brand" htmlFor="brand" hint={matchedBrand ? "Existing brand" : v.brandName ? "A new brand will be added" : "Type to search your brands"}>
              <div className="relative">
                {/* Chrome's own datalist arrow stays clickable but invisible under the same chevron the selects use. */}
                <Input
                  id="brand"
                  list="brand-options"
                  autoComplete="off"
                  value={v.brandName}
                  onChange={(e) => set("brandName", e.target.value)}
                  placeholder="Glowkind Skincare"
                  autoFocus={isNew}
                  className="pr-8 [&::-webkit-calendar-picker-indicator]:opacity-0"
                />
                <ChevronDown className="text-muted-foreground pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2" />
              </div>
              <datalist id="brand-options">
                {brands.map((b) => (
                  <option key={b.id} value={b.name} />
                ))}
              </datalist>
            </Field>
            {isNewBrand && workspace.gstRegistered && (
              <Field label="Brand's state" htmlFor="bstate" hint="Where they're billed. Decides CGST+SGST or IGST.">
                <NativeSelect id="bstate" value={newBrandState} onChange={(e) => setNewBrandState(e.target.value)}>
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
            <Field label="Campaign" htmlFor="title">
              <Input id="title" value={v.title} onChange={(e) => set("title", e.target.value)} placeholder="Diwali gifting reel" />
            </Field>
            <Field label="Stage" htmlFor="stage">
              <NativeSelect id="stage" value={v.stage} onChange={(e) => set("stage", e.target.value as Stage)}>
                {STAGES.map((s) => (
                  <option key={s} value={s}>
                    {STAGE_LABEL[s]}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Booked on" htmlFor="booked" hint="Puts the deal in a financial year.">
              <DateInput id="booked" value={v.bookedOn} onChange={(d) => d && set("bookedOn", d)} />
            </Field>
          </div>
          <Field label="Platforms" className="mt-5">
            <div className="flex flex-wrap gap-1.5">
              {PLATFORMS.filter((p) => !["SHARECHAT", "MOJ", "JOSH"].includes(p) || v.platforms.includes(p)).map((p) => {
                const on = v.platforms.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={on}
                    onClick={() => set("platforms", on ? v.platforms.filter((x) => x !== p) : [...v.platforms, p])}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-full border-[1.5px] px-3 text-[0.8125rem] font-semibold transition-colors",
                      on ? "border-foreground bg-foreground text-background" : "bg-card hover:bg-accent text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <PlatformIcon platform={p} className="size-3.5" />
                    {PLATFORM_LABEL[p]}
                  </button>
                );
              })}
            </div>
          </Field>
        </FormSection>

        <FormSection title="Money" description="Every rupee, before anyone pays.">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Locked deal value" htmlFor="amount" hint="Excluding GST. Type 1.5L or 85k if you like.">
              <MoneyInput id="amount" value={v.amount} onChange={(p) => set("amount", p)} />
            </Field>
            <Field label="Manager / agency fee" htmlFor="agency">
              <PercentInput id="agency" bps={v.agencyFeeBps} onChange={(b) => set("agencyFeeBps", b)} max={50} />
            </Field>
          </div>

          {v.agencyFeeBps > 0 && (
            <div className="bg-muted/60 mt-5 grid gap-5 rounded-2xl p-4 sm:grid-cols-2">
              <Field label="How the fee works">
                <SegmentedControl
                  value={v.agencyFeeMode}
                  onChange={(m) => set("agencyFeeMode", m)}
                  options={[
                    { value: "DEDUCTED", label: "Agency keeps it" },
                    { value: "PAID_BY_ME", label: "I pay the agency" },
                  ]}
                />
              </Field>
              <Field label="Agency or manager" htmlFor="agencyName" optional>
                <Input id="agencyName" value={v.agencyName} onChange={(e) => set("agencyName", e.target.value)} placeholder="Talent agency name" />
              </Field>
              <p className="text-muted-foreground text-xs leading-relaxed sm:col-span-2">
                {v.agencyFeeMode === "DEDUCTED"
                  ? "The agency takes its cut before paying you, so you invoice the amount after the fee. TDS and GST apply to that."
                  : "You invoice the brand for the full value and pay the agency its commission yourself."}
              </p>
            </div>
          )}

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field label="TDS the brand deducts" htmlFor="tds" hint={tdsPreset(v.tdsPreset).hint}>
              <NativeSelect id="tds" value={v.tdsPreset} onChange={(e) => set("tdsPreset", e.target.value)}>
                {TDS_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field
              label="GST"
              htmlFor="supply"
              hint={
                workspace.gstRegistered
                  ? v.supplyType === "AUTO"
                    ? (matchedBrand?.stateCode ?? newBrandState)
                      ? `Brand is in ${stateName(matchedBrand?.stateCode ?? newBrandState)}: ${SUPPLY_LABEL[autoSupply]}`
                      : "Add the brand's state to split CGST/SGST vs IGST correctly."
                    : undefined
                  : "You're not GST-registered (change in Settings)."
              }
            >
              <NativeSelect
                id="supply"
                value={v.supplyType}
                disabled={!workspace.gstRegistered}
                onChange={(e) => set("supplyType", e.target.value as DealFormValues["supplyType"])}
              >
                <option value="AUTO">Automatic ({SUPPLY_LABEL[autoSupply]})</option>
                <option value="INTRA">{SUPPLY_LABEL.INTRA}</option>
                <option value="INTER">{SUPPLY_LABEL.INTER}</option>
                <option value="EXPORT">{SUPPLY_LABEL.EXPORT}</option>
                <option value="NONE">{SUPPLY_LABEL.NONE}</option>
              </NativeSelect>
            </Field>
            {v.tdsPreset === "CUSTOM" && (
              <Field label="Custom TDS rate" htmlFor="tdsRate">
                <PercentInput id="tdsRate" bps={v.tdsBps} onChange={(b) => set("tdsBps", b)} max={30} />
              </Field>
            )}
          </div>

          <div className="mt-5 flex items-start justify-between gap-4 rounded-2xl border-[1.5px] p-4">
            <div>
              <div className="text-sm font-bold">Barter deal</div>
              <p className="text-muted-foreground text-xs leading-relaxed">
                Paid in products. Enter their market value above: barter is still taxable income, and brands may deduct TDS on it.
              </p>
            </div>
            <Switch checked={v.isBarter} onCheckedChange={(c) => set("isBarter", c)} aria-label="Barter deal" />
          </div>
        </FormSection>

        <FormSection title="Payment terms" description="When the brand owes you.">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Pays within" htmlFor="terms">
              <div className="flex gap-2">
                <div className="relative w-28 shrink-0">
                  <Input
                    id="terms"
                    inputMode="numeric"
                    value={String(v.paymentTermsDays)}
                    onChange={(e) => set("paymentTermsDays", Math.min(365, Number(e.target.value.replace(/\D/g, "")) || 0))}
                    className="figure pr-12"
                  />
                  <span className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm">days</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {[15, 30, 45, 60].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => set("paymentTermsDays", d)}
                      className={cn(
                        "figure h-9 rounded-[11px] border-[1.5px] px-2.5 text-xs font-bold transition-colors",
                        v.paymentTermsDays === d ? "border-foreground bg-foreground text-background" : "bg-card hover:bg-accent",
                      )}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </Field>
            <Field label="Counted from">
              <SegmentedControl
                value={v.termsFrom}
                onChange={(t) => set("termsFrom", t)}
                options={[
                  { value: "GO_LIVE", label: "Go-live date" },
                  { value: "INVOICE", label: "Invoice date" },
                ]}
              />
            </Field>
            <Field label="Expected go-live" htmlFor="golive" optional>
              <DateInput id="golive" value={v.goLiveOn} onChange={(d) => set("goLiveOn", d)} />
            </Field>
            <Field label="Brief or contract link" htmlFor="brief" optional>
              <Input id="brief" inputMode="url" value={v.briefUrl} onChange={(e) => set("briefUrl", e.target.value)} placeholder="https://drive.google.com/…" />
            </Field>
            <Field label="Exclusivity until" htmlFor="excl" optional hint="No competing brands until this date.">
              <DateInput id="excl" value={v.exclusivityUntil} onChange={(d) => set("exclusivityUntil", d)} />
            </Field>
            <Field label="Usage rights until" htmlFor="usage" optional hint="How long the brand can reuse your content.">
              <DateInput id="usage" value={v.usageRightsUntil} onChange={(d) => set("usageRightsUntil", d)} />
            </Field>
          </div>
        </FormSection>

        {isNew && (
          <FormSection
            title="Deliverables"
            description="What you owe the brand. Add dates to get reminders before drafts are due."
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setDeliverables((d) => [
                    ...d,
                    {
                      key: nextKey++,
                      type: "REEL",
                      platform: v.platforms[0] ?? "INSTAGRAM",
                      quantity: 1,
                      title: "",
                      draftDueOn: null,
                      goLiveOn: v.goLiveOn,
                    },
                  ])
                }
              >
                <Plus /> Add
              </Button>
            }
          >
            {deliverables.length === 0 ? (
              <p className="text-muted-foreground text-sm">None yet. You can also add them on the deal page later.</p>
            ) : (
              <ul className="space-y-3">
                {deliverables.map((d, i) => {
                  const update = (patch: Partial<DeliverableDraft>) =>
                    setDeliverables((all) => all.map((x) => (x.key === d.key ? { ...x, ...patch } : x)));
                  return (
                    <li key={d.key} className="bg-muted/60 grid grid-cols-2 gap-3 rounded-2xl p-3 sm:grid-cols-[4.5rem_1fr_1fr_1fr_1fr_auto] sm:items-end">
                      <Field label="Qty" htmlFor={`q${d.key}`}>
                        <Input
                          id={`q${d.key}`}
                          inputMode="numeric"
                          value={String(d.quantity)}
                          onChange={(e) => update({ quantity: Math.max(1, Math.min(99, Number(e.target.value.replace(/\D/g, "")) || 1)) })}
                          className="figure"
                        />
                      </Field>
                      <Field label="Type" htmlFor={`t${d.key}`}>
                        <NativeSelect id={`t${d.key}`} value={d.type} onChange={(e) => update({ type: e.target.value as DeliverableTypeId })}>
                          {DELIVERABLE_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {DELIVERABLE_TYPE_LABEL[t][0]}
                            </option>
                          ))}
                        </NativeSelect>
                      </Field>
                      <Field label="Platform" htmlFor={`p${d.key}`}>
                        <NativeSelect id={`p${d.key}`} value={d.platform} onChange={(e) => update({ platform: e.target.value as PlatformId })}>
                          {PLATFORMS.map((p) => (
                            <option key={p} value={p}>
                              {PLATFORM_LABEL[p]}
                            </option>
                          ))}
                        </NativeSelect>
                      </Field>
                      <Field label="Draft due" htmlFor={`dd${d.key}`}>
                        <DateInput id={`dd${d.key}`} value={d.draftDueOn} onChange={(x) => update({ draftDueOn: x })} />
                      </Field>
                      <Field label="Goes live" htmlFor={`gl${d.key}`}>
                        <DateInput id={`gl${d.key}`} value={d.goLiveOn} onChange={(x) => update({ goLiveOn: x })} />
                      </Field>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove deliverable ${i + 1}`}
                        onClick={() => setDeliverables((all) => all.filter((x) => x.key !== d.key))}
                        className="col-span-2 w-full sm:col-span-1 sm:w-9"
                      >
                        <Trash2 />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </FormSection>
        )}

        <FormSection title="Notes" description="Anything you'll want to remember: hashtags, do's and don'ts, the brand manager's quirks.">
          <Textarea rows={4} value={v.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Tag @brand, use #glowkindxaanya, no competitor products in frame." />
        </FormSection>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20">
        <BreakdownCard
          b={breakdown}
          agencyFeeBps={v.agencyFeeBps}
          tdsBps={tdsBps}
          gstBps={v.gstBps}
          supplyType={supply}
          eyebrow={source === "AI" ? (
            <span className="flex items-center gap-1.5">
              <Sparkles className="text-brand size-3" /> Filled from your brief · check it
            </span>
          ) : "Live breakdown"}
        />
        <div className="flex gap-2.5">
          <Button type="button" variant="outline" size="lg" className="flex-1" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" variant="brand" size="lg" className="pop-press shadow-pop-sm flex-1" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            {isNew ? "Add deal" : "Save changes"}
          </Button>
        </div>
      </aside>
    </form>
  );
}

function FormSection({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-card min-w-0 rounded-[22px] border-[1.5px] p-5 sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-[1.3125rem] leading-tight font-semibold tracking-[-0.02em]">{title}</h2>
          {description && <p className="text-muted-foreground mt-1 text-[0.8125rem] leading-relaxed font-medium">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
