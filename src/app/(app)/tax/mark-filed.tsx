"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DateInput, Field, MoneyInput } from "@/components/form";
import { formatDay } from "@/lib/dates";
import { markFiled, type FilingInput } from "./actions";

export interface FilingTarget {
  kind: FilingInput["kind"];
  period: string;
  dueOn: string;
  title: string;
}

const REF_LABEL: Record<FilingInput["kind"], string> = {
  GSTR1: "ARN",
  GSTR3B: "ARN",
  GST_PMT06: "CPIN / challan",
  ADVANCE_TAX: "Challan (BSR + serial)",
  ITR: "Acknowledgement no.",
};

export function MarkFiledButton({
  target,
  today,
  size = "sm",
  variant = "outline",
  label = "Mark filed",
}: {
  target: FilingTarget;
  today: string;
  size?: "sm" | "default" | "xs";
  variant?: "outline" | "default" | "ghost";
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size={size} variant={variant} onClick={() => setOpen(true)}>
        <Check /> {label}
      </Button>
      {open && <MarkFiledDialog target={target} today={today} onClose={() => setOpen(false)} />}
    </>
  );
}

export function MarkFiledDialog({ target, today, onClose }: { target: FilingTarget; today: string; onClose: () => void }) {
  const router = useRouter();
  const [filedOn, setFiledOn] = useState(today < target.dueOn ? today : today);
  const [reference, setReference] = useState("");
  const [amount, setAmount] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const withAmount = target.kind === "ADVANCE_TAX" || target.kind === "GST_PMT06" || target.kind === "GSTR3B";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{target.title}</DialogTitle>
          <DialogDescription>Due {formatDay(target.dueOn)}. Record it here once it&apos;s done on the portal.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={target.kind === "ADVANCE_TAX" || target.kind === "GST_PMT06" ? "Paid on" : "Filed on"} htmlFor="fon">
            <DateInput id="fon" value={filedOn} max={today} onChange={(d) => d && setFiledOn(d)} />
          </Field>
          <Field label={REF_LABEL[target.kind]} htmlFor="fref" optional>
            <Input id="fref" value={reference} onChange={(e) => setReference(e.target.value)} className="font-mono" />
          </Field>
          {withAmount && (
            <Field label={target.kind === "GSTR3B" ? "Tax paid with it" : "Amount paid"} htmlFor="famt" optional className="sm:col-span-2">
              <MoneyInput id="famt" value={amount} onChange={setAmount} />
            </Field>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await markFiled({
                  kind: target.kind,
                  period: target.period,
                  dueOn: target.dueOn,
                  filedOn,
                  reference: reference || null,
                  amount,
                });
                if (!res.ok) return void toast.error(res.error);
                toast.success("Marked as done");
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
