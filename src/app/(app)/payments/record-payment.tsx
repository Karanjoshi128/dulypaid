"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DateInput, Field, MoneyInput, NativeSelect } from "@/components/form";
import { formatINR } from "@/lib/money";
import { PAYMENT_MODE_LABEL, PAYMENT_MODES } from "@/lib/labels";
import { savePayment } from "./actions";

export interface PayableOption {
  /** null = a payment against the deal with no invoice (an advance). */
  invoiceId: string | null;
  dealId: string;
  label: string;
  outstanding: number;
  /** TDS still expected on this invoice (0 once a payment recorded TDS). */
  tdsRemaining: number;
}

export interface PaymentDraft {
  id?: string;
  key: string;
  receivedOn: string;
  amount: number | null;
  tdsDeducted: number | null;
  mode: (typeof PAYMENT_MODES)[number];
  reference: string;
  notes: string;
}

export function RecordPaymentButton({
  options,
  today,
  label = "Record payment",
  variant = "outline",
  size = "default",
  defaultOpen = false,
}: {
  options: PayableOption[];
  today: string;
  label?: string;
  variant?: "outline" | "default";
  size?: "default" | "sm";
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen && options.length > 0);
  return (
    <>
      <Button variant={variant} size={size} onClick={() => setOpen(true)} disabled={options.length === 0}>
        <Wallet /> {label}
      </Button>
      {/* Mounted only while open, so every opening starts from fresh figures. */}
      {open && <PaymentDialog open onOpenChange={setOpen} options={options} today={today} />}
    </>
  );
}

const keyOf = (o: PayableOption) => o.invoiceId ?? `deal:${o.dealId}`;

export function PaymentDialog({
  open,
  onOpenChange,
  options,
  today,
  editing,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  options: PayableOption[];
  today: string;
  editing?: PaymentDraft;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const initialKey = editing?.key ?? (options[0] ? keyOf(options[0]) : "");
  const [selKey, setSelKey] = useState(initialKey);
  const sel = options.find((o) => keyOf(o) === selKey) ?? options[0];
  const suggestedAmount = sel ? Math.max(0, sel.outstanding - sel.tdsRemaining) : null;
  const [d, setD] = useState<PaymentDraft>(
    editing ?? {
      key: initialKey,
      receivedOn: today,
      amount: suggestedAmount,
      tdsDeducted: sel?.tdsRemaining ?? 0,
      mode: "BANK_TRANSFER",
      reference: "",
      notes: "",
    },
  );
  const set = <K extends keyof PaymentDraft>(k: K, v: PaymentDraft[K]) => setD((s) => ({ ...s, [k]: v }));

  function pick(key: string) {
    setSelKey(key);
    const o = options.find((x) => keyOf(x) === key);
    if (o && !editing) {
      setD((s) => ({ ...s, amount: Math.max(0, o.outstanding - o.tdsRemaining), tdsDeducted: o.tdsRemaining }));
    }
  }

  const settles = (d.amount ?? 0) + (d.tdsDeducted ?? 0);
  const left = sel ? sel.outstanding + (editing ? settles : 0) - settles : 0;

  function save() {
    if (!sel) return;
    start(async () => {
      const res = await savePayment({
        id: editing?.id,
        dealId: sel.dealId,
        invoiceId: sel.invoiceId,
        receivedOn: d.receivedOn,
        amount: d.amount ?? 0,
        tdsDeducted: d.tdsDeducted ?? 0,
        mode: d.mode,
        reference: d.reference || null,
        notes: d.notes || null,
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(editing ? "Payment updated" : "Payment recorded");
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit payment" : "Record a payment"}</DialogTitle>
          <DialogDescription>
            Enter what reached your bank and the TDS the brand deducted. Together they settle the invoice.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          {options.length > 1 && !editing && (
            <Field label="For" htmlFor="pfor" className="sm:col-span-2">
              <NativeSelect id="pfor" value={selKey} onChange={(e) => pick(e.target.value)}>
                {options.map((o) => (
                  <option key={keyOf(o)} value={keyOf(o)}>
                    {o.label}
                    {o.outstanding > 0 ? ` · ${formatINR(o.outstanding)} due` : ""}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          )}
          <Field label="Credited to bank" htmlFor="pamt">
            <MoneyInput id="pamt" value={d.amount} onChange={(v) => set("amount", v)} />
          </Field>
          <Field label="TDS deducted" htmlFor="ptds" hint="Check the brand's payment advice.">
            <MoneyInput id="ptds" value={d.tdsDeducted} onChange={(v) => set("tdsDeducted", v)} />
          </Field>
          <Field label="Received on" htmlFor="pdate">
            <DateInput id="pdate" value={d.receivedOn} max={today} onChange={(v) => v && set("receivedOn", v)} />
          </Field>
          <Field label="Mode" htmlFor="pmode">
            <NativeSelect id="pmode" value={d.mode} onChange={(e) => set("mode", e.target.value as PaymentDraft["mode"])}>
              {PAYMENT_MODES.map((m) => (
                <option key={m} value={m}>
                  {PAYMENT_MODE_LABEL[m]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="UTR / reference" htmlFor="pref" optional className="sm:col-span-2">
            <Input id="pref" value={d.reference} onChange={(e) => set("reference", e.target.value)} placeholder="HDFCN52026102512345" className="font-mono" />
          </Field>
        </div>
        {sel?.invoiceId && (
          <div className="bg-muted/50 flex items-center justify-between rounded-xl px-4 py-3 text-sm">
            <span className="text-muted-foreground">Left on this invoice after this</span>
            <span className={left <= 100 ? "figure text-paid-ink font-medium" : "figure font-medium"}>
              {left <= 100 ? "Settled" : formatINR(left)}
            </span>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={pending || !sel}>
            {pending && <Loader2 className="animate-spin" />}
            {editing ? "Save" : "Record payment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
