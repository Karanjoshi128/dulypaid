"use client";

import { useId, useMemo, useState, useTransition } from "react";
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
import { formatINR, formatPercent } from "@/lib/money";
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
  /** First contact on file, if any. The new-deal form only asks for one when this is empty. */
  contactName?: string | null;
}

/** Workspace defaults, so an edited deal opens "More details" only when something differs. */
export interface DealDefaults {
  agencyFeeMode: "DEDUCTED" | "PAID_BY_ME";
  tdsPreset: string;
  paymentTermsDays: number;
  termsFrom: "INVOICE" | "GO_LIVE";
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

/** Fields that live behind "More details". A server error on one of them opens it. */
const DETAIL_FIELDS: Record<string, string> = {
  agencyFeeMode: "agencyName",
  agencyName: "agencyName",
  tdsPreset: "tds",
  tdsBps: "tdsRate",
  supplyType: "supply",
  paymentTermsDays: "terms",
  termsFrom: "terms",
  bookedOn: "booked",
  exclusivityUntil: "excl",
  usageRightsUntil: "usage",
  briefUrl: "brief",
  notes: "notes",
};
/** Server error keys for fields in the main sections, mapped to their input ids. */
const MAIN_FIELDS: Record<string, string> = {
  brandName: "brand",
  brandStateCode: "bstate",
  title: "title",
  amount: "amount",
  goLiveOn: "golive",
  name: "cname",
  email: "cemail",
  phone: "cphone",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d][\d\s-]{6,18}$/;

let nextKey = 1;

export function DealForm({
  initial,
  brands,
  workspace,
  aiEnabled,
  defaults,
}: {
  initial: DealFormValues;
  brands: BrandOption[];
  workspace: { gstRegistered: boolean; stateCode: string | null };
  aiEnabled: boolean;
  defaults?: DealDefaults;
}) {
  const router = useRouter();
  const [v, setV] = useState<DealFormValues>(initial);
  const [deliverables, setDeliverables] = useState<DeliverableDraft[]>([]);
  const [source, setSource] = useState<"MANUAL" | "AI">("MANUAL");
  const [newBrandState, setNewBrandState] = useState("");
  const [contact, setContact] = useState({ name: "", email: "", phone: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const isNew = !v.id;
  const moreId = useId();
  const clearError = (k: string) => {
    if (!errors[k]) return;
    setErrors((all) => {
      const next = { ...all };
      delete next[k];
      return next;
    });
  };
  const set = <K extends keyof DealFormValues>(k: K, val: DealFormValues[K]) => {
    setV((s) => ({ ...s, [k]: val }));
    clearError(k);
  };

  const matchedBrand = brands.find((b) => b.name.toLowerCase() === v.brandName.trim().toLowerCase());
  const isNewBrand = !matchedBrand && v.brandName.trim().length > 0;
  const autoSupply = supplyTypeFor(
    workspace.gstRegistered,
    workspace.stateCode,
    matchedBrand ? matchedBrand.stateCode : newBrandState || null,
  );
  const supply: SupplyType = v.supplyType === "AUTO" ? autoSupply : v.supplyType;
  const tdsBps = tdsBpsFor(v.tdsPreset, v.tdsBps);

  // "More details" starts open when the deal already uses any of it.
  const [moreOpen, setMoreOpen] = useState(() => {
    const base = defaults ?? initial;
    return Boolean(
      (initial.agencyFeeBps > 0 && initial.agencyFeeMode !== base.agencyFeeMode) ||
        initial.tdsPreset !== base.tdsPreset ||
        (initial.supplyType !== "AUTO" && initial.supplyType !== autoSupply) ||
        initial.paymentTermsDays !== base.paymentTermsDays ||
        initial.termsFrom !== base.termsFrom ||
        initial.isBarter ||
        initial.exclusivityUntil ||
        initial.usageRightsUntil ||
        initial.briefUrl ||
        initial.notes,
    );
  });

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

  // Only ask for a contact when the brand doesn't have one on file.
  const askContact = isNew && !matchedBrand?.contactName;

  const moreSummary = [
    tdsBps > 0 ? `TDS ${formatPercent(tdsBps)}` : "No TDS",
    supply === "NONE" ? "No GST" : supply === "EXPORT" ? "Export, no GST" : `GST ${formatPercent(v.gstBps)}`,
    `paid within ${v.paymentTermsDays} days of ${v.termsFrom === "GO_LIVE" ? "go-live" : "the invoice"}`,
    v.isBarter && "barter",
    (v.exclusivityUntil || v.usageRightsUntil) && "rights",
    v.notes.trim() && "notes",
  ]
    .filter(Boolean)
    .join(" · ");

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
    // Terms, rights and notes from the brief live in "More details": open it so they get checked.
    if (p.paymentTermsDays || p.exclusivityUntil || p.usageRightsUntil || p.isBarter || p.notes) setMoreOpen(true);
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

  /** Show an error under its field, opening "More details" if that's where it is, and focus it. */
  function showErrors(next: Record<string, string>) {
    setErrors(next);
    const first = Object.keys(next)[0];
    if (!first) return;
    if (first in DETAIL_FIELDS) setMoreOpen(true);
    const target = DETAIL_FIELDS[first] ?? MAIN_FIELDS[first];
    toast.error(next[first]);
    if (target) {
      requestAnimationFrame(() => {
        const el = document.getElementById(target);
        el?.scrollIntoView({ block: "center", behavior: "smooth" });
        el?.focus({ preventScroll: true });
      });
    }
  }

  function submit() {
    const errs: Record<string, string> = {};
    if (!v.brandName.trim()) errs.brandName = "Add the brand's name.";
    if (!v.title.trim()) errs.title = "Give the campaign a name.";
    if (v.amount === null) errs.amount = "Enter the deal amount. Use 0 for a barter deal.";
    if (askContact && contact.email.trim() && !EMAIL_RE.test(contact.email.trim())) errs.email = "Enter a valid email.";
    if (askContact && contact.phone.trim() && !PHONE_RE.test(contact.phone.trim())) errs.phone = "Enter a valid phone number.";
    if (Object.keys(errs).length) return showErrors(errs);

    const payload: DealInput = {
      id: v.id,
      brandId: matchedBrand?.id ?? null,
      brandName: v.brandName.trim(),
      brandStateCode: isNewBrand && newBrandState ? newBrandState : undefined,
      title: v.title,
      stage: v.stage,
      platforms: v.platforms,
      amount: v.amount!,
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
      contact:
        askContact && (contact.name.trim() || contact.email.trim() || contact.phone.trim())
          ? { name: contact.name.trim() || null, email: contact.email.trim() || null, phone: contact.phone.trim() || null }
          : undefined,
    };
    start(async () => {
      const res = await saveDeal(payload);
      if (!res.ok) {
        // runAction reports validation failures as "field: message".
        const m = res.error.match(/^(\w+): (.+)$/);
        if (m && (m[1] in DETAIL_FIELDS || m[1] in MAIN_FIELDS)) return showErrors({ [m[1]]: m[2] });
        return void toast.error(res.error);
      }
      toast.success(isNew ? "Deal added" : "Deal saved");
      router.push(`/deals/${res.data.id}`);
      router.refresh();
    });
  }

  const submitLabel = isNew ? "Add deal" : "Save changes";

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-start"
    >
      <div className="min-w-0 space-y-6">
        {isNew && aiEnabled && <BriefImport onParsed={applyBrief} />}

        <FormSection title="The deal" description="Who it's with and what they're paying. That's all you need to start.">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Brand"
              htmlFor="brand"
              error={errors.brandName}
              hint={matchedBrand ? "Existing brand" : v.brandName ? "A new brand will be added" : "Type to search your brands"}
            >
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
                  aria-invalid={Boolean(errors.brandName) || undefined}
                  aria-describedby="brand-msg"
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
            <Field label="Campaign" htmlFor="title" error={errors.title}>
              <Input
                id="title"
                value={v.title}
                onChange={(e) => set("title", e.target.value)}
                placeholder="Diwali gifting reel"
                aria-invalid={Boolean(errors.title) || undefined}
                aria-describedby={errors.title ? "title-msg" : undefined}
              />
            </Field>
            {isNewBrand && workspace.gstRegistered && (
              <Field label="Brand's state" htmlFor="bstate" optional hint="Where the brand is billed. Your invoice needs it for GST.">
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
            <Field
              label="Deal amount (before GST)"
              htmlFor="amount"
              error={errors.amount}
              hint="What the brand agreed to pay you. Type 1.5L or 85k if you like."
            >
              <MoneyInput
                id="amount"
                value={v.amount}
                onChange={(p) => set("amount", p)}
                aria-invalid={Boolean(errors.amount) || undefined}
              />
            </Field>
            <Field
              label="Manager or agency fee"
              htmlFor="agency"
              hint={
                v.agencyFeeBps > 0
                  ? `${v.agencyFeeMode === "DEDUCTED" ? "Your agency keeps it before paying you" : "You pay it yourself"}. Change this in More details.`
                  : "Leave at 0 if you don't have one."
              }
            >
              <PercentInput id="agency" bps={v.agencyFeeBps} onChange={(b) => set("agencyFeeBps", b)} max={50} />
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
            <Field label="Goes live" htmlFor="golive" optional hint="Roughly when your content goes up.">
              <DateInput id="golive" value={v.goLiveOn} onChange={(d) => set("goLiveOn", d)} />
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

        {askContact && (
          <FormSection
            title="Brand contact"
            optional
            description="Who gets your invoice and payment reminders. We save it to the brand."
          >
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="Name" htmlFor="cname">
                <Input
                  id="cname"
                  autoComplete="off"
                  value={contact.name}
                  onChange={(e) => setContact((c) => ({ ...c, name: e.target.value }))}
                  placeholder="Priya Mehta"
                />
              </Field>
              <Field label="Email" htmlFor="cemail" error={errors.email}>
                <Input
                  id="cemail"
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  value={contact.email}
                  onChange={(e) => {
                    setContact((c) => ({ ...c, email: e.target.value }));
                    clearError("email");
                  }}
                  placeholder="priya@brand.com"
                  aria-invalid={Boolean(errors.email) || undefined}
                  aria-describedby={errors.email ? "cemail-msg" : undefined}
                />
              </Field>
              <Field label="Phone or WhatsApp" htmlFor="cphone" error={errors.phone}>
                <Input
                  id="cphone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="off"
                  value={contact.phone}
                  onChange={(e) => {
                    setContact((c) => ({ ...c, phone: e.target.value }));
                    clearError("phone");
                  }}
                  placeholder="+91 98765 43210"
                  aria-invalid={Boolean(errors.phone) || undefined}
                  aria-describedby={errors.phone ? "cphone-msg" : undefined}
                />
              </Field>
            </div>
          </FormSection>
        )}

        {isNew && (
          <FormSection
            title="Deliverables"
            optional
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

        <section className="bg-card min-w-0 rounded-[22px] border-[1.5px]">
          <h2>
            <button
              type="button"
              aria-expanded={moreOpen}
              aria-controls={moreId}
              onClick={() => setMoreOpen((o) => !o)}
              className="focus-visible:ring-ring/45 flex w-full items-center gap-3 rounded-[22px] p-5 text-left outline-none focus-visible:ring-3 sm:p-6"
            >
              <span className="min-w-0 flex-1">
                <span className="font-display block text-[1.3125rem] leading-tight font-semibold tracking-[-0.02em]">More details</span>
                <span className="text-muted-foreground mt-1 block text-[0.8125rem] leading-relaxed font-medium">
                  {moreOpen ? "Tax, payment terms, rights and notes. The defaults suit most deals." : moreSummary}
                </span>
              </span>
              <span className="text-muted-foreground flex shrink-0 items-center gap-1 text-xs font-bold">
                <span className="max-sm:sr-only">{moreOpen ? "Hide" : "Show"}</span>
                <ChevronDown className={cn("size-4 transition-transform", moreOpen && "rotate-180")} aria-hidden />
              </span>
            </button>
          </h2>

          <div id={moreId} hidden={!moreOpen} className="space-y-7 px-5 pb-6 sm:px-6">
            {v.agencyFeeBps > 0 && (
              <DetailGroup title="Manager or agency">
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="How the fee is paid">
                    <SegmentedControl
                      value={v.agencyFeeMode}
                      onChange={(m) => set("agencyFeeMode", m)}
                      options={[
                        { value: "DEDUCTED", label: "Agency keeps it" },
                        { value: "PAID_BY_ME", label: "I pay the agency" },
                      ]}
                    />
                  </Field>
                  <Field label="Agency or manager" htmlFor="agencyName" optional error={errors.agencyName}>
                    <Input id="agencyName" value={v.agencyName} onChange={(e) => set("agencyName", e.target.value)} placeholder="Talent agency name" />
                  </Field>
                  <p className="text-muted-foreground text-xs leading-relaxed sm:col-span-2">
                    {v.agencyFeeMode === "DEDUCTED"
                      ? "The agency takes its cut before paying you, so you invoice the amount after the fee. TDS and GST apply to that."
                      : "You invoice the brand for the full amount and pay the agency its commission yourself."}
                  </p>
                </div>
              </DetailGroup>
            )}

            <DetailGroup title="Tax">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="TDS the brand deducts" htmlFor="tds" error={errors.tdsPreset} hint={tdsPreset(v.tdsPreset).hint}>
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
                  error={errors.supplyType}
                  hint={
                    workspace.gstRegistered
                      ? v.supplyType === "AUTO"
                        ? (matchedBrand?.stateCode ?? newBrandState)
                          ? `Brand is in ${stateName(matchedBrand?.stateCode ?? newBrandState)}: ${SUPPLY_LABEL[autoSupply]}`
                          : "Add the brand's state so the invoice charges the right GST."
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
                    <option value="AUTO">Automatic: {SUPPLY_LABEL[autoSupply]}</option>
                    <option value="INTRA">{SUPPLY_LABEL.INTRA}</option>
                    <option value="INTER">{SUPPLY_LABEL.INTER}</option>
                    <option value="EXPORT">{SUPPLY_LABEL.EXPORT}</option>
                    <option value="NONE">{SUPPLY_LABEL.NONE}</option>
                  </NativeSelect>
                </Field>
                {v.tdsPreset === "CUSTOM" && (
                  <Field label="Custom TDS rate" htmlFor="tdsRate" error={errors.tdsBps}>
                    <PercentInput id="tdsRate" bps={v.tdsBps} onChange={(b) => set("tdsBps", b)} max={30} />
                  </Field>
                )}
              </div>
              <div className="mt-5 flex items-start justify-between gap-4 rounded-2xl border-[1.5px] p-4">
                <div>
                  <div className="text-sm font-bold">Barter deal</div>
                  <p className="text-muted-foreground text-xs leading-relaxed">
                    Paid in products. Enter their market value as the deal amount: barter is still taxable income, and brands
                    may deduct TDS on it.
                  </p>
                </div>
                <Switch checked={v.isBarter} onCheckedChange={(c) => set("isBarter", c)} aria-label="Barter deal" />
              </div>
            </DetailGroup>

            <DetailGroup title="Payment">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Pays within" htmlFor="terms" error={errors.paymentTermsDays}>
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
                          aria-pressed={v.paymentTermsDays === d}
                          aria-label={`${d} days`}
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
                <Field label="Booked on" htmlFor="booked" error={errors.bookedOn} hint="Decides which financial year the deal counts in.">
                  <DateInput id="booked" required value={v.bookedOn} onChange={(d) => d && set("bookedOn", d)} />
                </Field>
              </div>
            </DetailGroup>

            <DetailGroup title="Rights and paperwork">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Exclusivity until" htmlFor="excl" optional error={errors.exclusivityUntil} hint="No competing brands until this date.">
                  <DateInput id="excl" value={v.exclusivityUntil} onChange={(d) => set("exclusivityUntil", d)} />
                </Field>
                <Field label="Usage rights until" htmlFor="usage" optional error={errors.usageRightsUntil} hint="How long the brand can reuse your content.">
                  <DateInput id="usage" value={v.usageRightsUntil} onChange={(d) => set("usageRightsUntil", d)} />
                </Field>
                <Field label="Brief or contract link" htmlFor="brief" optional error={errors.briefUrl} className="sm:col-span-2">
                  <Input
                    id="brief"
                    inputMode="url"
                    value={v.briefUrl}
                    onChange={(e) => set("briefUrl", e.target.value)}
                    placeholder="https://drive.google.com/…"
                    aria-invalid={Boolean(errors.briefUrl) || undefined}
                    aria-describedby={errors.briefUrl ? "brief-msg" : undefined}
                  />
                </Field>
              </div>
            </DetailGroup>

            <DetailGroup title="Notes">
              <Field
                label={<span className="sr-only">Notes</span>}
                htmlFor="notes"
                error={errors.notes}
                hint="Anything you'll want to remember: hashtags, do's and don'ts, the brand manager's quirks."
              >
                <Textarea
                  id="notes"
                  rows={4}
                  value={v.notes}
                  onChange={(e) => set("notes", e.target.value)}
                  placeholder="Tag @brand, use #glowkindxaanya, no competitor products in frame."
                />
              </Field>
            </DetailGroup>
          </div>
        </section>
      </div>

      <aside id="deal-breakdown" className="scroll-mt-24 space-y-4 lg:sticky lg:top-20">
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
        <div className="flex gap-2.5 max-lg:hidden">
          <Button type="button" variant="outline" size="lg" className="flex-1" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" variant="brand" size="lg" className="pop-press shadow-pop-sm flex-1" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            {submitLabel}
          </Button>
        </div>
      </aside>

      {/* Phone and tablet: the money and the button stay in reach above the tab bar. */}
      <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-30 lg:hidden">
        <div className="bg-card border-foreground shadow-pop-sm flex items-center gap-3 rounded-[20px] border-2 py-2 pr-2 pl-4">
          <a href="#deal-breakdown" className="min-w-0 flex-1 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/45">
            <span className="text-muted-foreground block text-xs font-bold">You keep</span>
            <span className="figure-display block truncate text-xl leading-tight">{formatINR(breakdown.netReceivable)}</span>
            <span className="text-muted-foreground block truncate text-[0.6875rem] font-medium underline underline-offset-2">
              See the breakdown
            </span>
          </a>
          <Button type="submit" variant="brand" size="lg" className="pop-press shrink-0" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}

function FormSection({
  title,
  description,
  action,
  optional,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-card min-w-0 rounded-[22px] border-[1.5px] p-5 sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-[1.3125rem] leading-tight font-semibold tracking-[-0.02em]">
            {title}
            {optional && <span className="text-muted-foreground ml-2 font-sans text-xs font-medium tracking-normal">Optional</span>}
          </h2>
          {description && <p className="text-muted-foreground mt-1 text-[0.8125rem] leading-relaxed font-medium">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function DetailGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t-[1.5px] border-dashed pt-5 first:border-t-0 first:pt-0">
      <h3 className="label-caps mb-4">{title}</h3>
      {children}
    </div>
  );
}
