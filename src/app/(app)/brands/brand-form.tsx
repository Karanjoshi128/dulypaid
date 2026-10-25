"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, NativeSelect, SegmentedControl } from "@/components/form";
import { gstinState, isValidGSTIN, OUTSIDE_INDIA, STATES } from "@/lib/gst";
import { saveBrand, type BrandInput } from "./actions";

export interface BrandValues {
  id?: string;
  name: string;
  kind: "BRAND" | "AGENCY";
  legalName: string;
  gstin: string;
  pan: string;
  stateCode: string;
  address: string;
  city: string;
  pincode: string;
  website: string;
  industry: string;
  paymentTermsDays: string;
  notes: string;
  showOnMediaKit: boolean;
}

export const EMPTY_BRAND: BrandValues = {
  name: "",
  kind: "BRAND",
  legalName: "",
  gstin: "",
  pan: "",
  stateCode: "",
  address: "",
  city: "",
  pincode: "",
  website: "",
  industry: "",
  paymentTermsDays: "",
  notes: "",
  showOnMediaKit: false,
};

export function BrandDialog({
  open,
  onOpenChange,
  initial,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initial: BrandValues;
  onSaved?: (id: string) => void;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [pending, start] = useTransition();
  const set = <K extends keyof BrandValues>(k: K, val: BrandValues[K]) => setV((s) => ({ ...s, [k]: val }));
  const gstinOk = !v.gstin || isValidGSTIN(v.gstin);

  function save() {
    const payload: BrandInput = {
      id: v.id,
      name: v.name,
      kind: v.kind,
      legalName: v.legalName,
      gstin: v.gstin,
      pan: v.pan,
      stateCode: v.stateCode || null,
      address: v.address,
      city: v.city,
      pincode: v.pincode,
      website: v.website,
      industry: v.industry,
      paymentTermsDays: v.paymentTermsDays ? Number(v.paymentTermsDays) : null,
      notes: v.notes,
      showOnMediaKit: v.showOnMediaKit,
    };
    start(async () => {
      const res = await saveBrand(payload);
      if (!res.ok) return void toast.error(res.error);
      toast.success(v.id ? "Brand saved" : "Brand added");
      onOpenChange(false);
      if (onSaved) onSaved(res.data.id);
      else router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{v.id ? "Edit brand" : "Add a brand"}</DialogTitle>
          <DialogDescription>Billing details go on your invoices. The state decides CGST+SGST or IGST.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="bn">
            <Input id="bn" autoFocus value={v.name} onChange={(e) => set("name", e.target.value)} placeholder="Glowkind" />
          </Field>
          <Field label="This is a">
            <SegmentedControl
              value={v.kind}
              onChange={(k) => set("kind", k)}
              options={[
                { value: "BRAND", label: "Brand" },
                { value: "AGENCY", label: "Agency" },
              ]}
            />
          </Field>
          <Field label="Legal name" htmlFor="bl" optional hint="As on their GST certificate.">
            <Input id="bl" value={v.legalName} onChange={(e) => set("legalName", e.target.value)} placeholder="Glowkind Beauty Pvt Ltd" />
          </Field>
          <Field label="GSTIN" htmlFor="bg" optional error={gstinOk ? null : "That GSTIN doesn't check out"}>
            <Input
              id="bg"
              aria-invalid={!gstinOk || undefined}
              aria-describedby={gstinOk ? undefined : "bg-msg"}
              value={v.gstin}
              onChange={(e) => {
                const g = e.target.value.toUpperCase().replace(/\s/g, "");
                // Only a complete, valid GSTIN says which state; a half-typed one would flip it at random.
                const st = isValidGSTIN(g) ? gstinState(g) : null;
                setV((s) => ({ ...s, gstin: g, stateCode: st && STATES.some((x) => x.code === st) ? st : s.stateCode }));
              }}
              className="font-mono uppercase"
              maxLength={15}
              placeholder="27AAPFU0939F1ZV"
            />
          </Field>
          <Field label="State" htmlFor="bs">
            <NativeSelect id="bs" value={v.stateCode} onChange={(e) => set("stateCode", e.target.value)}>
              <option value="">Select…</option>
              {STATES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
              <option value={OUTSIDE_INDIA}>Outside India (export)</option>
            </NativeSelect>
          </Field>
          <Field label="Pays within (days)" htmlFor="bt" optional hint="Their usual terms, if they're consistent.">
            <Input id="bt" inputMode="numeric" value={v.paymentTermsDays} onChange={(e) => set("paymentTermsDays", e.target.value.replace(/\D/g, "").slice(0, 3))} className="figure" placeholder="45" />
          </Field>
          <Field label="Billing address" htmlFor="ba" optional className="sm:col-span-2">
            <Textarea id="ba" rows={2} value={v.address} onChange={(e) => set("address", e.target.value)} />
          </Field>
          <Field label="City" htmlFor="bc" optional>
            <Input id="bc" value={v.city} onChange={(e) => set("city", e.target.value)} />
          </Field>
          <Field label="PIN code" htmlFor="bp" optional>
            <Input id="bp" inputMode="numeric" value={v.pincode} onChange={(e) => set("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))} className="figure" />
          </Field>
          <Field label="PAN" htmlFor="bpan" optional>
            <Input id="bpan" value={v.pan} onChange={(e) => set("pan", e.target.value.toUpperCase())} className="font-mono uppercase" maxLength={10} />
          </Field>
          <Field label="Website" htmlFor="bw" optional>
            <Input id="bw" inputMode="url" value={v.website} onChange={(e) => set("website", e.target.value)} placeholder="glowkind.in" />
          </Field>
          <Field label="Industry" htmlFor="bi" optional>
            <Input id="bi" value={v.industry} onChange={(e) => set("industry", e.target.value)} placeholder="Beauty" />
          </Field>
          <Field label="Notes" htmlFor="bno" optional className="sm:col-span-2">
            <Textarea id="bno" rows={2} value={v.notes} onChange={(e) => set("notes", e.target.value)} />
          </Field>
          <div className="flex items-center justify-between gap-4 rounded-xl border p-3 sm:col-span-2">
            <div>
              <div className="text-sm font-medium">Show on my media kit</div>
              <p className="text-muted-foreground text-xs">List them under &ldquo;Brands I&apos;ve worked with&rdquo;.</p>
            </div>
            <Switch checked={v.showOnMediaKit} onCheckedChange={(c) => set("showOnMediaKit", c)} aria-label="Show on media kit" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={pending || !v.name.trim() || !gstinOk}>
            {pending && <Loader2 className="animate-spin" />}
            {v.id ? "Save" : "Add brand"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** "Add brand" button that opens the dialog; opens on load when ?new=1. */
export function AddBrandButton({ autoOpen = false }: { autoOpen?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(autoOpen);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Add brand</Button>
      {open && (
        <BrandDialog
          open
          onOpenChange={setOpen}
          initial={EMPTY_BRAND}
          onSaved={(id) => router.push(`/brands/${id}`)}
        />
      )}
    </>
  );
}
