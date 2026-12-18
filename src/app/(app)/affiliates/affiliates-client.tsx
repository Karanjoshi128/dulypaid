"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Archive, Check, Copy, Loader2, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { DateInput, Field, MoneyInput, NativeSelect } from "@/components/form";
import { EARNING_STATUS_LABEL, EARNING_STATUSES, NETWORK_LABEL, NETWORKS } from "@/lib/labels";
import { archiveLink, archiveProgram, deleteEarning, saveEarning, saveLink, saveProgram, type EarningInput, type ProgramInput } from "./actions";

export function CopyButton({ text, label = "Copy", size = "xs", className }: { text: string; label?: string; size?: "xs" | "sm" | "default"; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      variant="outline"
      size={size}
      className={className}
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
    >
      {done ? <Check /> : <Copy />} {done ? "Copied" : label}
    </Button>
  );
}

/** 14-day click sparkline. Single series, so no legend: the title names it. */
export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  const max = Math.max(1, ...values);
  const w = 112;
  const h = 28;
  const step = w / Math.max(1, values.length - 1);
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(h - 3 - (v / max) * (h - 6)).toFixed(1)}`).join(" ");
  // Stretches to its box (className) without thickening the line.
  return (
    <svg
      width={className ? undefined : w}
      height={className ? undefined : h}
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className={className}
      role="img"
      aria-label={`Clicks over the last ${values.length} days: ${values.reduce((a, b) => a + b, 0)}`}
    >
      <polyline points={`0,${h} ${pts} ${w},${h}`} fill="var(--chart-ink)" fillOpacity={0.1} stroke="none" />
      <polyline points={pts} fill="none" stroke="var(--chart-ink)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// ------------------------------------------------------------------- links

export interface LinkValues {
  id?: string;
  title: string;
  url: string;
  slug: string;
  couponCode: string;
  programId: string;
  showOnPage: boolean;
}

export function LinkDialog({ initial, programs, base, onClose }: { initial: LinkValues; programs: { id: string; name: string }[]; base: string; onClose: () => void }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [pending, start] = useTransition();
  const set = <K extends keyof LinkValues>(k: K, val: LinkValues[K]) => setV((s) => ({ ...s, [k]: val }));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{v.id ? "Edit link" : "New tracked link"}</DialogTitle>
          <DialogDescription>Share the short link anywhere. Every click is counted, then sent on to the destination.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label="Title" htmlFor="lt" hint="Shown on your media kit page.">
            <Input id="lt" autoFocus value={v.title} onChange={(e) => set("title", e.target.value)} placeholder="My camera kit" />
          </Field>
          <Field label="Destination" htmlFor="lu" hint="Your affiliate URL from Amazon, EarnKaro, Wishlink…">
            <Input id="lu" inputMode="url" value={v.url} onChange={(e) => set("url", e.target.value)} placeholder="https://amzn.to/…" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Short link" htmlFor="ls" optional hint={`${base}/l/${v.slug || "auto"}`}>
              <Input id="ls" value={v.slug} onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} placeholder="auto" className="font-mono" />
            </Field>
            <Field label="Coupon code" htmlFor="lc" optional>
              <Input id="lc" value={v.couponCode} onChange={(e) => set("couponCode", e.target.value.toUpperCase())} className="font-mono" />
            </Field>
            <Field label="Program" htmlFor="lp" optional className="sm:col-span-2">
              <NativeSelect id="lp" value={v.programId} onChange={(e) => set("programId", e.target.value)}>
                <option value="">None</option>
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-xl border p-3">
            <div className="text-sm">
              <div className="font-medium">Show on my media kit</div>
              <p className="text-muted-foreground text-xs">Listed under &ldquo;Shop my favourites&rdquo;.</p>
            </div>
            <Switch checked={v.showOnPage} onCheckedChange={(c) => set("showOnPage", c)} aria-label="Show on media kit" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await saveLink({ ...v, slug: v.slug || null, couponCode: v.couponCode || null, programId: v.programId || null });
                if (!res.ok) return void toast.error(res.error);
                toast.success(v.id ? "Link saved" : "Link created");
                onClose();
                router.refresh();
              })
            }
          >
            {pending && <Loader2 className="animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function NewLinkButton({ programs, base }: { programs: { id: string; name: string }[]; base: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus /> New link
      </Button>
      {open && (
        <LinkDialog
          base={base}
          programs={programs}
          onClose={() => setOpen(false)}
          initial={{ title: "", url: "", slug: "", couponCode: "", programId: programs[0]?.id ?? "", showOnPage: true }}
        />
      )}
    </>
  );
}

export function LinkMenu({ value, programs, base }: { value: LinkValues; programs: { id: string; name: string }[]; base: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="Link actions" disabled={pending} className="text-muted-foreground hover:bg-accent hover:text-foreground grid size-8 place-items-center rounded-md">
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuItem onClick={() => setEditing(true)}>
            <Pencil /> Edit
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              if (!confirm("Archive this link? It stops redirecting.")) return;
              start(async () => {
                const res = await archiveLink(value.id!);
                if (!res.ok) toast.error(res.error);
                else router.refresh();
              });
            }}
          >
            <Archive /> Archive
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {editing && <LinkDialog base={base} programs={programs} initial={value} onClose={() => setEditing(false)} />}
    </>
  );
}

// ---------------------------------------------------------------- programs

export interface ProgramValues {
  id?: string;
  name: string;
  network: ProgramInput["network"];
  commission: string;
  cookieDays: string;
  payoutThreshold: number | null;
  payoutNote: string;
  dashboardUrl: string;
  notes: string;
}

export function ProgramDialog({ initial, onClose }: { initial: ProgramValues; onClose: () => void }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [pending, start] = useTransition();
  const set = <K extends keyof ProgramValues>(k: K, val: ProgramValues[K]) => setV((s) => ({ ...s, [k]: val }));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{v.id ? "Edit program" : "Add a program"}</DialogTitle>
          <DialogDescription>Commission terms, payout thresholds and where to log in.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Network" htmlFor="pn">
            <NativeSelect
              id="pn"
              value={v.network}
              onChange={(e) => {
                const n = e.target.value as ProgramValues["network"];
                setV((s) => ({ ...s, network: n, name: s.name || NETWORK_LABEL[n] }));
              }}
            >
              {NETWORKS.map((n) => (
                <option key={n} value={n}>
                  {NETWORK_LABEL[n]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Name" htmlFor="pname">
            <Input id="pname" value={v.name} onChange={(e) => set("name", e.target.value)} placeholder="Amazon Associates" />
          </Field>
          <Field label="Commission" htmlFor="pc" optional>
            <Input id="pc" value={v.commission} onChange={(e) => set("commission", e.target.value)} placeholder="Up to 9% by category" />
          </Field>
          <Field label="Cookie window (days)" htmlFor="pk" optional>
            <Input id="pk" inputMode="numeric" value={v.cookieDays} onChange={(e) => set("cookieDays", e.target.value.replace(/\D/g, "").slice(0, 3))} className="figure" />
          </Field>
          <Field label="Payout threshold" htmlFor="pt" optional>
            <MoneyInput id="pt" value={v.payoutThreshold} onChange={(p) => set("payoutThreshold", p)} />
          </Field>
          <Field label="Pays out" htmlFor="pp" optional>
            <Input id="pp" value={v.payoutNote} onChange={(e) => set("payoutNote", e.target.value)} placeholder="Monthly, ~60 days after month end" />
          </Field>
          <Field label="Dashboard link" htmlFor="pd" optional className="sm:col-span-2">
            <Input id="pd" inputMode="url" value={v.dashboardUrl} onChange={(e) => set("dashboardUrl", e.target.value)} placeholder="https://affiliate-program.amazon.in" />
          </Field>
          <Field label="Notes" htmlFor="pno" optional className="sm:col-span-2">
            <Textarea id="pno" rows={2} value={v.notes} onChange={(e) => set("notes", e.target.value)} />
          </Field>
        </div>
        <DialogFooter className="sm:justify-between">
          {v.id ? (
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => {
                if (!confirm("Archive this program?")) return;
                start(async () => {
                  const res = await archiveProgram(v.id!);
                  if (!res.ok) return void toast.error(res.error);
                  onClose();
                  router.refresh();
                });
              }}
            >
              <Archive /> Archive
            </Button>
          ) : (
            <span />
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              disabled={pending || !v.name.trim()}
              onClick={() =>
                start(async () => {
                  const res = await saveProgram({
                    id: v.id,
                    name: v.name,
                    network: v.network,
                    commission: v.commission || null,
                    cookieDays: v.cookieDays ? Number(v.cookieDays) : null,
                    payoutThreshold: v.payoutThreshold,
                    payoutNote: v.payoutNote || null,
                    dashboardUrl: v.dashboardUrl || null,
                    notes: v.notes || null,
                  });
                  if (!res.ok) return void toast.error(res.error);
                  toast.success("Program saved");
                  onClose();
                  router.refresh();
                })
              }
            >
              {pending && <Loader2 className="animate-spin" />}
              Save
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ProgramButton({ initial, label, variant = "outline" }: { initial?: ProgramValues; label: string; variant?: "outline" | "ghost" | "default" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} size="sm" onClick={() => setOpen(true)}>
        {initial ? <Pencil /> : <Plus />} {label}
      </Button>
      {open && (
        <ProgramDialog
          onClose={() => setOpen(false)}
          initial={
            initial ?? { name: "", network: "AMAZON", commission: "", cookieDays: "", payoutThreshold: null, payoutNote: "", dashboardUrl: "", notes: "" }
          }
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------- earnings

export interface EarningValues {
  id?: string;
  programId: string;
  month: string;
  amount: number | null;
  orders: string;
  clicks: string;
  status: EarningInput["status"];
  paidOn: string | null;
}

export function EarningDialog({ initial, programs, onClose }: { initial: EarningValues; programs: { id: string; name: string }[]; onClose: () => void }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [pending, start] = useTransition();
  const set = <K extends keyof EarningValues>(k: K, val: EarningValues[K]) => setV((s) => ({ ...s, [k]: val }));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{v.id ? "Edit earnings" : "Log earnings"}</DialogTitle>
          <DialogDescription>Copy the month&apos;s numbers from the program&apos;s dashboard.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Program" htmlFor="ep">
            <NativeSelect id="ep" value={v.programId} onChange={(e) => set("programId", e.target.value)}>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Month" htmlFor="em">
            <Input id="em" type="month" value={v.month} onChange={(e) => set("month", e.target.value)} className="figure" />
          </Field>
          <Field label="Commission" htmlFor="ea">
            <MoneyInput id="ea" value={v.amount} onChange={(p) => set("amount", p)} />
          </Field>
          <Field label="Status" htmlFor="es">
            <NativeSelect id="es" value={v.status} onChange={(e) => set("status", e.target.value as EarningValues["status"])}>
              {EARNING_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {EARNING_STATUS_LABEL[s]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Orders" htmlFor="eo" optional>
            <Input id="eo" inputMode="numeric" value={v.orders} onChange={(e) => set("orders", e.target.value.replace(/\D/g, ""))} className="figure" />
          </Field>
          <Field label="Clicks" htmlFor="ec" optional>
            <Input id="ec" inputMode="numeric" value={v.clicks} onChange={(e) => set("clicks", e.target.value.replace(/\D/g, ""))} className="figure" />
          </Field>
          {v.status === "PAID" && (
            <Field label="Paid on" htmlFor="epo" className="sm:col-span-2">
              <DateInput id="epo" value={v.paidOn} onChange={(d) => set("paidOn", d)} />
            </Field>
          )}
        </div>
        <DialogFooter className="sm:justify-between">
          {v.id ? (
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await deleteEarning(v.id!);
                  if (!res.ok) return void toast.error(res.error);
                  onClose();
                  router.refresh();
                })
              }
            >
              <Trash2 /> Delete
            </Button>
          ) : (
            <span />
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              disabled={pending || !v.programId}
              onClick={() =>
                start(async () => {
                  const res = await saveEarning({
                    id: v.id,
                    programId: v.programId,
                    month: v.month,
                    amount: v.amount ?? 0,
                    orders: v.orders ? Number(v.orders) : null,
                    clicks: v.clicks ? Number(v.clicks) : null,
                    status: v.status,
                    paidOn: v.paidOn,
                  });
                  if (!res.ok) return void toast.error(res.error);
                  toast.success("Saved");
                  onClose();
                  router.refresh();
                })
              }
            >
              {pending && <Loader2 className="animate-spin" />}
              Save
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EarningButton({
  programs,
  initial,
  label,
  variant = "outline",
}: {
  programs: { id: string; name: string }[];
  initial: EarningValues;
  label: string;
  variant?: "outline" | "ghost" | "default";
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} size="sm" onClick={() => setOpen(true)} disabled={programs.length === 0}>
        {initial.id ? <Pencil /> : <Plus />} {label}
      </Button>
      {open && <EarningDialog programs={programs} initial={initial} onClose={() => setOpen(false)} />}
    </>
  );
}
