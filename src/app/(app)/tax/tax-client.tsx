"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Loader2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Field, MoneyInput } from "@/components/form";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StatusPill } from "@/components/bits";
import { saveFyPlan, unmarkFiled } from "./actions";
import { setTdsStatus } from "../payments/actions";

export function UnmarkFiledButton({ kind, period }: { kind: string; period: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="xs"
      disabled={pending}
      aria-label="Undo filed"
      onClick={() =>
        start(async () => {
          const res = await unmarkFiled(kind, period);
          if (!res.ok) toast.error(res.error);
          else router.refresh();
        })
      }
    >
      <Undo2 /> Undo
    </Button>
  );
}

const TDS_TONE = { PENDING: "due", CONFIRMED: "paid", MISMATCH: "late", NONE: "muted" } as const;
const TDS_TEXT = { PENDING: "Pending", CONFIRMED: "In Form 168", MISMATCH: "Mismatch", NONE: "-" } as const;

export function TdsControls({
  paymentId,
  status,
  certificate,
  canEdit,
}: {
  paymentId: string;
  status: "PENDING" | "CONFIRMED" | "MISMATCH" | "NONE";
  certificate: boolean;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (s: "PENDING" | "CONFIRMED" | "MISMATCH", cert?: boolean) =>
    start(async () => {
      const res = await setTdsStatus(paymentId, s, cert);
      if (!res.ok) toast.error(res.error);
      else router.refresh();
    });

  if (!canEdit) return <StatusPill tone={TDS_TONE[status]}>{TDS_TEXT[status]}</StatusPill>;
  return (
    <div className="flex items-center justify-end gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger disabled={pending} className="rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/30">
          <StatusPill tone={TDS_TONE[status]}>
            {pending ? <Loader2 className="size-3 animate-spin" /> : null}
            {TDS_TEXT[status]}
          </StatusPill>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onClick={() => set("CONFIRMED")}>
            <Check /> Shows in Form 168
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => set("MISMATCH")}>Amount differs / missing</DropdownMenuItem>
          <DropdownMenuItem onClick={() => set("PENDING")}>Not checked yet</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <label className="text-muted-foreground flex items-center gap-1.5 text-xs whitespace-nowrap">
        <Switch size="sm" checked={certificate} disabled={pending} onCheckedChange={(c) => set(status === "NONE" ? "PENDING" : status, c)} aria-label="Form 16A received" />
        16A
      </label>
    </div>
  );
}

export function AdvanceTaxPlan({
  fy,
  estimate,
  presumptive,
  canEdit,
}: {
  fy: string;
  estimate: number;
  presumptive: boolean;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [est, setEst] = useState<number | null>(estimate);
  const [pres, setPres] = useState(presumptive);
  const [pending, start] = useTransition();
  return (
    <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
      <Field label="Estimated income tax for the year" htmlFor="est" hint="After TDS is credited. Your CA can give you this number; update it as the year goes.">
        <MoneyInput id="est" value={est} onChange={setEst} disabled={!canEdit} />
      </Field>
      <div className="flex items-center gap-4">
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={pres} onCheckedChange={setPres} disabled={!canEdit} aria-label="Presumptive taxation" />
          Presumptive scheme
        </label>
        {canEdit && (
          <Button
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await saveFyPlan(fy, est ?? 0, pres);
                if (!res.ok) return void toast.error(res.error);
                toast.success("Saved");
                router.refresh();
              })
            }
          >
            {pending && <Loader2 className="animate-spin" />}
            Save
          </Button>
        )}
      </div>
    </div>
  );
}
