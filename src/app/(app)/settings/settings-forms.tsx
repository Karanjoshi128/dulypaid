"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import Link from "next/link";
import { ArrowLeft, ChevronDown, Copy, Loader2, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Field, NativeSelect, PercentInput, SegmentedControl } from "@/components/form";
import { gstinState, isValidGSTIN, STATES } from "@/lib/gst";
import { TDS_PRESETS, tdsPreset } from "@/lib/finance";
import { formatInvoiceNumber } from "@/lib/invoice-number";
import { cn } from "@/lib/utils";
import {
  changeRole,
  deleteWorkspace,
  inviteMember,
  leaveWorkspace,
  removeMember,
  revokeInvite,
  saveBusiness,
  saveDefaults,
  saveDigest,
  saveInvoicing,
  saveUserName,
  type BusinessInput,
  type DefaultsInput,
} from "./actions";
import { APP_NAME } from "@/lib/brand";

export function Card({ title, description, children, footer }: { title: string; description?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <section className="bg-card rounded-2xl border">
      <div className="p-5 sm:p-6">
        <h2 className="text-[0.9375rem] font-semibold tracking-tight">{title}</h2>
        {description && <p className="text-muted-foreground mt-0.5 text-xs leading-relaxed">{description}</p>}
        <div className="mt-5">{children}</div>
      </div>
      {footer && <div className="bg-muted/40 flex flex-wrap items-center justify-end gap-3 rounded-b-2xl border-t px-5 py-3 sm:px-6">{footer}</div>}
    </section>
  );
}

/** Saves, then goes back to `next` (a same-origin path, already checked by the page) if there is one. */
function useSave(next?: string | null) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const save = (fn: () => Promise<{ ok: boolean; error?: string }>, msg = "Saved") =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return void toast.error(res.error ?? "Couldn't save");
      toast.success(msg);
      if (next) router.push(next);
      router.refresh();
    });
  return { pending, save };
}

const returnLabel = (next: string) => (next.startsWith("/invoices") ? "your invoice" : next.startsWith("/deals") ? "your deal" : "where you were");

/** Shown when another page sent the person here to fill something in. */
function ReturnBanner({ next }: { next: string }) {
  return (
    <div className="bg-brand/10 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-sm">
      <span className="font-semibold">Save and we&apos;ll take you back to {returnLabel(next)}.</span>
      <Link href={next} className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs font-semibold">
        <ArrowLeft className="size-3.5" /> Back without saving
      </Link>
    </div>
  );
}

function SaveButton({ pending, disabled, label = "Save" }: { pending: boolean; disabled?: boolean; label?: string }) {
  return (
    <Button type="submit" disabled={pending || disabled}>
      {pending && <Loader2 className="animate-spin" />}
      {label}
    </Button>
  );
}

// ---------------------------------------------------------------- profile

export function NameForm({ name, email }: { name: string; email: string }) {
  const [v, setV] = useState(name);
  const { pending, save } = useSave();
  return (
    <form onSubmit={(e) => (e.preventDefault(), save(() => saveUserName(v)))}>
      <Card title="Your profile" description="How you appear to your team and in activity logs." footer={<SaveButton pending={pending} disabled={!v.trim()} />}>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name" htmlFor="un">
            <Input id="un" value={v} onChange={(e) => setV(e.target.value)} />
          </Field>
          <Field label="Email" htmlFor="ue" hint="You sign in with this.">
            <Input id="ue" value={email} disabled />
          </Field>
        </div>
      </Card>
    </form>
  );
}

// ---------------------------------------------------------------- business

export function BusinessForm({
  initial,
  next,
}: {
  initial: Required<{ [K in keyof BusinessInput]: NonNullable<BusinessInput[K]> }>;
  next?: string | null;
}) {
  const [v, setV] = useState(initial);
  const { pending, save } = useSave(next);
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((s) => ({ ...s, [k]: val }));
  const gstinOk = !v.gstin || isValidGSTIN(v.gstin);
  return (
    <form onSubmit={(e) => (e.preventDefault(), save(() => saveBusiness(v)))} className="space-y-4">
      {next && <ReturnBanner next={next} />}
      <Card
        title="Business details"
        description="Printed on every invoice. Use the name and address on your PAN or GST registration."
        footer={<SaveButton pending={pending} disabled={!gstinOk} label={next ? "Save and go back" : "Save"} />}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Legal name" htmlFor="bl" hint="Your name as on PAN, or your firm's name.">
            <Input id="bl" value={v.legalName} onChange={(e) => set("legalName", e.target.value)} />
          </Field>
          <Field label="PAN" htmlFor="bp">
            <Input id="bp" value={v.pan} maxLength={10} onChange={(e) => set("pan", e.target.value.toUpperCase())} className="font-mono uppercase" placeholder="ABCDE1234F" />
          </Field>
          <Field label="Address" htmlFor="ba1" className="sm:col-span-2">
            <Input id="ba1" value={v.addressLine1} onChange={(e) => set("addressLine1", e.target.value)} placeholder="Flat, building, street" />
          </Field>
          <Field label="Address line 2" htmlFor="ba2" optional className="sm:col-span-2">
            <Input id="ba2" value={v.addressLine2} onChange={(e) => set("addressLine2", e.target.value)} placeholder="Area" />
          </Field>
          <Field label="City" htmlFor="bc">
            <Input id="bc" value={v.city} onChange={(e) => set("city", e.target.value)} />
          </Field>
          <Field label="PIN code" htmlFor="bpin">
            <Input id="bpin" inputMode="numeric" value={v.pincode} onChange={(e) => set("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))} className="figure" />
          </Field>
          <Field label="State" htmlFor="bs">
            <NativeSelect id="bs" value={v.stateCode} onChange={(e) => set("stateCode", e.target.value)}>
              <option value="">Select…</option>
              {STATES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Phone" htmlFor="bph" optional>
            <Input id="bph" type="tel" value={v.phone} onChange={(e) => set("phone", e.target.value)} />
          </Field>
          <Field label="Billing email" htmlFor="be" className="sm:col-span-2" hint="Replies to invoices and nudges come here.">
            <Input id="be" type="email" value={v.businessEmail} onChange={(e) => set("businessEmail", e.target.value)} />
          </Field>
        </div>

        <div className="mt-6 space-y-4 rounded-xl border p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium">GST registered</div>
              <p className="text-muted-foreground text-xs">Mandatory once your services cross ₹20 lakh a year (₹10 lakh in special category states).</p>
            </div>
            <Switch checked={v.gstRegistered} onCheckedChange={(c) => set("gstRegistered", c)} aria-label="GST registered" />
          </div>
          {v.gstRegistered && (
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="GSTIN" htmlFor="bg" error={gstinOk ? null : "That GSTIN doesn't check out"}>
                <Input
                  id="bg"
                  aria-invalid={!gstinOk || undefined}
                  aria-describedby={gstinOk ? undefined : "bg-msg"}
                  value={v.gstin}
                  maxLength={15}
                  onChange={(e) => {
                    const g = e.target.value.toUpperCase().replace(/\s/g, "");
                    // Only a complete, valid GSTIN says which state; a half-typed one would flip it at random.
                    const st = isValidGSTIN(g) ? gstinState(g) : null;
                    setV((s) => ({ ...s, gstin: g, stateCode: st && STATES.some((x) => x.code === st) ? st : s.stateCode }));
                  }}
                  className="font-mono uppercase"
                />
              </Field>
              <Field label="Return filing" hint="QRMP is for turnover up to ₹5 crore.">
                <SegmentedControl
                  value={v.gstFrequency}
                  onChange={(f) => set("gstFrequency", f)}
                  options={[
                    { value: "MONTHLY", label: "Monthly" },
                    { value: "QUARTERLY", label: "Quarterly (QRMP)" },
                  ]}
                />
              </Field>
            </div>
          )}
        </div>

        <div className="mt-4 space-y-4 rounded-xl border p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium">Udyam (MSME) registered</div>
              <p className="text-muted-foreground text-xs">Brands must pay registered micro and small enterprises within 45 days, or owe interest. We add it to invoices and reminders.</p>
            </div>
            <Switch checked={v.msmeRegistered} onCheckedChange={(c) => set("msmeRegistered", c)} aria-label="MSME registered" />
          </div>
          {v.msmeRegistered && (
            <Field label="Udyam registration number" htmlFor="bu">
              <Input id="bu" value={v.udyamNumber} onChange={(e) => set("udyamNumber", e.target.value.toUpperCase())} className="font-mono uppercase" placeholder="UDYAM-MH-19-0123456" />
            </Field>
          )}
        </div>
      </Card>
    </form>
  );
}

// --------------------------------------------------------------- invoicing

export function InvoicingForm({
  initial,
  fy,
  nextSeq,
  next,
}: {
  initial: {
    invoicePrefix: string;
    sacCode: string;
    signatoryName: string;
    bankName: string;
    bankAccountName: string;
    bankAccountNumber: string;
    bankIfsc: string;
    upiId: string;
    invoiceNotes: string;
  };
  fy: string;
  nextSeq: number;
  next?: string | null;
}) {
  const [v, setV] = useState({ ...initial, nextNumber: String(nextSeq) });
  const { pending, save } = useSave(next);
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((s) => ({ ...s, [k]: val }));
  const nextNo = Number(v.nextNumber) || nextSeq;
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save(() =>
          saveInvoicing({
            ...v,
            nextNumber: Number(v.nextNumber) !== nextSeq ? Number(v.nextNumber) || null : null,
            signatoryName: v.signatoryName || null,
            bankName: v.bankName || null,
            bankAccountName: v.bankAccountName || null,
            bankAccountNumber: v.bankAccountNumber || null,
            bankIfsc: v.bankIfsc || null,
            upiId: v.upiId || null,
            invoiceNotes: v.invoiceNotes || null,
          }),
        );
      }}
    >
      {next && <ReturnBanner next={next} />}
      <Card
        title="Invoicing"
        description="Numbering, payment details and the default note on invoices."
        footer={<SaveButton pending={pending} label={next ? "Save and go back" : "Save"} />}
      >
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Number prefix" htmlFor="ip">
            <Input id="ip" value={v.invoicePrefix} maxLength={5} onChange={(e) => set("invoicePrefix", e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ""))} className="font-mono" />
          </Field>
          <Field label={`Next number (FY ${fy})`} htmlFor="in" hint={`Moving to ${APP_NAME} mid-year? Continue your series.`}>
            <Input id="in" inputMode="numeric" value={v.nextNumber} onChange={(e) => set("nextNumber", e.target.value.replace(/\D/g, "").slice(0, 4))} className="figure" />
          </Field>
          <Field label="Preview">
            <div className="bg-muted/50 figure flex h-9 items-center rounded-lg border px-3 text-sm">{formatInvoiceNumber(v.invoicePrefix || "INV", fy, nextNo)}</div>
          </Field>
          <Field label="SAC code" htmlFor="is" hint="998361: advertising and promotion services.">
            <Input id="is" value={v.sacCode} onChange={(e) => set("sacCode", e.target.value.replace(/\D/g, "").slice(0, 8))} className="figure" />
          </Field>
          <Field label="Signatory" htmlFor="isg" optional className="sm:col-span-2">
            <Input id="isg" value={v.signatoryName} onChange={(e) => set("signatoryName", e.target.value)} placeholder="Name printed above 'Authorised signatory'" />
          </Field>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <Field label="Account holder" htmlFor="iah">
            <Input id="iah" value={v.bankAccountName} onChange={(e) => set("bankAccountName", e.target.value)} />
          </Field>
          <Field label="Account number" htmlFor="ian">
            <Input id="ian" inputMode="numeric" value={v.bankAccountNumber} onChange={(e) => set("bankAccountNumber", e.target.value.replace(/[^\d\s]/g, ""))} className="figure" />
          </Field>
          <Field label="IFSC" htmlFor="iif">
            <Input id="iif" value={v.bankIfsc} maxLength={11} onChange={(e) => set("bankIfsc", e.target.value.toUpperCase())} className="font-mono uppercase" placeholder="HDFC0001234" />
          </Field>
          <Field label="Bank and branch" htmlFor="ibn" optional>
            <Input id="ibn" value={v.bankName} onChange={(e) => set("bankName", e.target.value)} />
          </Field>
          <Field label="UPI ID" htmlFor="iupi" optional>
            <Input id="iupi" value={v.upiId} onChange={(e) => set("upiId", e.target.value)} placeholder="name@okhdfcbank" />
          </Field>
          <Field label="Default note" htmlFor="inote" optional className="sm:col-span-2">
            <Textarea id="inote" rows={3} value={v.invoiceNotes} onChange={(e) => set("invoiceNotes", e.target.value)} placeholder="Thank you for the collaboration. Kindly share the TDS certificate (Form 16A) once deposited." />
          </Field>
        </div>
      </Card>
    </form>
  );
}

// ---------------------------------------------------------------- defaults

export function DefaultsForm({ initial }: { initial: Omit<DefaultsInput, "agencyName"> & { agencyName: string } }) {
  const [v, setV] = useState(initial);
  const { pending, save } = useSave();
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((s) => ({ ...s, [k]: val }));
  return (
    <form onSubmit={(e) => (e.preventDefault(), save(() => saveDefaults({ ...v, agencyName: v.agencyName || null })))}>
      <Card title="Deal defaults" description="Pre-filled on every new deal. Each deal can still override them." footer={<SaveButton pending={pending} />}>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Manager / agency fee" htmlFor="da">
            <PercentInput id="da" bps={v.defaultAgencyFeeBps} onChange={(b) => set("defaultAgencyFeeBps", b)} max={50} />
          </Field>
          <Field label="Agency or manager name" htmlFor="dan" optional>
            <Input id="dan" value={v.agencyName} onChange={(e) => set("agencyName", e.target.value)} />
          </Field>
          <Field label="How the fee works" className="sm:col-span-2">
            <SegmentedControl
              value={v.defaultAgencyMode}
              onChange={(m) => set("defaultAgencyMode", m)}
              options={[
                { value: "DEDUCTED", label: "Agency keeps its cut" },
                { value: "PAID_BY_ME", label: "I pay the agency" },
              ]}
            />
          </Field>
          <Field label="TDS brands deduct" htmlFor="dt" hint={tdsPreset(v.defaultTdsPreset).hint}>
            <NativeSelect id="dt" value={v.defaultTdsPreset} onChange={(e) => set("defaultTdsPreset", e.target.value)}>
              {TDS_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {v.defaultTdsPreset === "CUSTOM" ? (
            <Field label="Custom TDS rate" htmlFor="dtc">
              <PercentInput id="dtc" bps={v.defaultTdsBps} onChange={(b) => set("defaultTdsBps", b)} max={30} />
            </Field>
          ) : (
            <Field label="GST rate" htmlFor="dg" hint="18% for advertising and promotion services.">
              <PercentInput id="dg" bps={v.defaultGstBps} onChange={(b) => set("defaultGstBps", b)} max={40} />
            </Field>
          )}
          <Field label="Brands pay within (days)" htmlFor="dd">
            <Input id="dd" inputMode="numeric" value={String(v.defaultTermsDays)} onChange={(e) => set("defaultTermsDays", Math.min(365, Number(e.target.value.replace(/\D/g, "")) || 0))} className="figure" />
          </Field>
          <Field label="Counted from">
            <SegmentedControl
              value={v.defaultTermsFrom}
              onChange={(t) => set("defaultTermsFrom", t)}
              options={[
                { value: "GO_LIVE", label: "Go-live" },
                { value: "INVOICE", label: "Invoice" },
              ]}
            />
          </Field>
        </div>
        <div className="mt-6 grid gap-5 border-t pt-6 sm:grid-cols-2">
          <Field label="Payment reminders, days before due" htmlFor="dl">
            <Input id="dl" inputMode="numeric" value={String(v.reminderLeadDays)} onChange={(e) => set("reminderLeadDays", Math.max(1, Math.min(30, Number(e.target.value.replace(/\D/g, "")) || 1)))} className="figure" />
          </Field>
          <div className="flex items-center justify-between gap-4 rounded-xl border p-3">
            <div className="text-sm">
              <div className="font-medium">Advance tax reminders</div>
              <p className="text-muted-foreground text-xs">15 Jun, Sep, Dec and Mar.</p>
            </div>
            <Switch checked={v.trackAdvanceTax} onCheckedChange={(c) => set("trackAdvanceTax", c)} aria-label="Advance tax reminders" />
          </div>
        </div>
        <details className="group mt-6 rounded-xl border">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/45 [&::-webkit-details-marker]:hidden">
            <span>
              <span className="block text-sm font-semibold">Advanced</span>
              <span className="text-muted-foreground block text-xs">Rates and dates we already fill in for you. Change them only if your accountant says so.</span>
            </span>
            <ChevronDown className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-180" />
          </summary>
          <div className="grid gap-5 border-t px-4 py-4 sm:grid-cols-2">
            <Field
              label="RBI bank rate"
              htmlFor="dbr"
              hint="Used to work out the interest a late brand owes you when you're MSME registered (3 times this rate). Update it when the RBI changes it (rbi.org.in)."
            >
              <PercentInput id="dbr" bps={v.msmeBankRateBps} onChange={(b) => set("msmeBankRateBps", b)} max={20} />
            </Field>
            <Field
              label="Income tax return due date (MM-DD)"
              htmlFor="ditr"
              hint="When your yearly return is due, for reminders. 07-31 for most creators; 10-31 if your accounts are audited."
            >
              <Input id="ditr" value={v.itrDueOn} onChange={(e) => set("itrDueOn", e.target.value)} className="figure" maxLength={5} placeholder="07-31" />
            </Field>
          </div>
        </details>
      </Card>
    </form>
  );
}

// ----------------------------------------------------------- notifications

export function DigestForm({ frequency, emailConfigured, allowed }: { frequency: "DAILY" | "WEEKLY" | "OFF"; emailConfigured: boolean; allowed: boolean }) {
  const [v, setV] = useState(frequency);
  const { pending, save } = useSave();
  return (
    <form onSubmit={(e) => (e.preventDefault(), save(() => saveDigest(v)))}>
      <Card
        title="Email digest"
        description="One email listing what needs you: payments due and overdue, drafts, approvals, TDS checks and tax deadlines. Nothing is sent on days with nothing to say."
        footer={<SaveButton pending={pending} />}
      >
        <SegmentedControl
          value={v}
          onChange={setV}
          options={[
            { value: "DAILY", label: "Every morning" },
            { value: "WEEKLY", label: "Mondays" },
            { value: "OFF", label: "Off" },
          ]}
        />
        {(!emailConfigured || !allowed) && (
          <p className="text-muted-foreground mt-3 text-xs">
            {!emailConfigured ? "Email digests aren't switched on yet. Your choice is saved, and they start as soon as they are. Reminders still show under the bell." : "Digests are part of Pro. Your choice is saved for when you upgrade."}
          </p>
        )}
      </Card>
    </form>
  );
}

// -------------------------------------------------------------------- team

const ROLE_OPTIONS = [
  { value: "MANAGER", label: "Manager" },
  { value: "ACCOUNTANT", label: "Accountant" },
  { value: "VIEWER", label: "Viewer" },
  { value: "OWNER", label: "Owner" },
];

export function InviteForm({ roleHints }: { roleHints: Record<string, string> }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("MANAGER");
  const [link, setLink] = useState<string | null>(null);
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await inviteMember(email, role);
          if (!res.ok) return void toast.error(res.error);
          setLink(res.data.url);
          toast.success(res.data.emailed ? `Invite emailed to ${email}` : "Invite created. Share the link below.");
          setEmail("");
          router.refresh();
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_11rem_auto] sm:items-end">
        <Field label="Email" htmlFor="ti">
          <Input id="ti" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="manager@agency.com" />
        </Field>
        <Field label="Role" htmlFor="tr">
          <NativeSelect id="tr" value={role} onChange={(e) => setRole(e.target.value)}>
            {ROLE_OPTIONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <UserPlus />} Invite
        </Button>
      </div>
      <p className="text-muted-foreground text-xs">{roleHints[role]}</p>
      {link && (
        <div className="bg-muted/50 flex items-center gap-2 rounded-xl border p-2 pl-3">
          <span className="figure min-w-0 flex-1 truncate text-xs">{link}</span>
          <Button type="button" size="sm" variant="outline" onClick={() => void navigator.clipboard.writeText(link).then(() => toast.success("Copied"))}>
            <Copy /> Copy
          </Button>
        </div>
      )}
    </form>
  );
}

export function MemberRow({
  member,
  isSelf,
  canAdmin,
}: {
  member: { id: string; name: string; email: string; role: string };
  isSelf: boolean;
  canAdmin: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) toast.error(res.error);
      else router.refresh();
    });
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <span className="bg-brand text-brand-foreground grid size-8 shrink-0 place-items-center rounded-full text-[0.6875rem] font-extrabold uppercase">
        {(member.name || member.email).slice(0, 2)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">
          {member.name || member.email.split("@")[0]} {isSelf && <span className="text-muted-foreground font-normal">(you)</span>}
        </div>
        <div className="text-muted-foreground truncate text-xs">{member.email}</div>
      </div>
      {canAdmin && !isSelf ? (
        <>
          <NativeSelect aria-label="Role" value={member.role} disabled={pending} onChange={(e) => run(() => changeRole(member.id, e.target.value))} className="w-36">
            {ROLE_OPTIONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </NativeSelect>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Remove ${member.email}`}
            disabled={pending}
            onClick={() => confirm(`Remove ${member.email} from this workspace?`) && run(() => removeMember(member.id))}
          >
            <Trash2 />
          </Button>
        </>
      ) : (
        <span className="label-caps">{member.role.toLowerCase()}</span>
      )}
    </li>
  );
}

export function RevokeInviteButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await revokeInvite(id);
          if (!res.ok) toast.error(res.error);
          else router.refresh();
        })
      }
    >
      Revoke
    </Button>
  );
}

// -------------------------------------------------------------------- data

export function DangerZone({ handle, isOwner, canLeave }: { handle: string; isOwner: boolean; canLeave: boolean }) {
  const router = useRouter();
  const [confirmText, setConfirmText] = useState("");
  const [pending, start] = useTransition();
  return (
    <section className="border-late/30 rounded-2xl border">
      <div className="p-5 sm:p-6">
        <h2 className="text-late-ink text-[0.9375rem] font-semibold tracking-tight">Danger zone</h2>
        {canLeave && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b pb-5">
            <div className="text-sm">
              <div className="font-medium">Leave this workspace</div>
              <p className="text-muted-foreground text-xs">You lose access. The workspace and its data stay.</p>
            </div>
            <Button
              variant="outline"
              disabled={pending}
              onClick={() =>
                confirm("Leave this workspace?") &&
                start(async () => {
                  const res = await leaveWorkspace();
                  if (!res.ok) return void toast.error(res.error);
                  router.push("/dashboard");
                  router.refresh();
                })
              }
            >
              Leave
            </Button>
          </div>
        )}
        {isOwner && (
          <div className="mt-5 space-y-3">
            <div className="text-sm">
              <div className="font-medium">Delete the workspace</div>
              <p className="text-muted-foreground text-xs">
                Permanently deletes every deal, invoice, payment, file and link. Download your data first. Type <span className="figure text-foreground">{handle}</span> to confirm.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder={handle} className={cn("max-w-56 font-mono")} aria-label="Type the handle to confirm" />
              <Button
                variant="destructive"
                disabled={pending || confirmText !== handle}
                onClick={() =>
                  start(async () => {
                    const res = await deleteWorkspace(confirmText);
                    if (!res.ok) return void toast.error(res.error);
                    router.push("/dashboard");
                    router.refresh();
                  })
                }
              >
                {pending && <Loader2 className="animate-spin" />}
                Delete forever
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
