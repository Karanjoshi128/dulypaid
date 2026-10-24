"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { DateInput, Field, MoneyInput, NativeSelect } from "@/components/form";
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABEL } from "@/lib/labels";
import { deleteExpense, saveExpense, type ExpenseInput } from "./actions";

export interface ExpenseValues {
  id?: string;
  spentOn: string;
  category: ExpenseInput["category"];
  vendor: string;
  description: string;
  amount: number | null;
  gstAmount: number | null;
  dealId: string;
}

export function ExpenseDialog({
  initial,
  deals,
  today,
  onClose,
}: {
  initial: ExpenseValues;
  deals: { id: string; label: string }[];
  today: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [pending, start] = useTransition();
  const set = <K extends keyof ExpenseValues>(k: K, val: ExpenseValues[K]) => setV((s) => ({ ...s, [k]: val }));

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{v.id ? "Edit expense" : "Add an expense"}</DialogTitle>
          <DialogDescription>Business costs lower your taxable profit. GST on them may be claimable as input credit.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Vendor" htmlFor="ev">
            <Input id="ev" autoFocus value={v.vendor} onChange={(e) => set("vendor", e.target.value)} placeholder="Croma" />
          </Field>
          <Field label="Date" htmlFor="ed">
            <DateInput id="ed" value={v.spentOn} max={today} onChange={(d) => d && set("spentOn", d)} />
          </Field>
          <Field label="Category" htmlFor="ec">
            <NativeSelect id="ec" value={v.category} onChange={(e) => set("category", e.target.value as ExpenseValues["category"])}>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {EXPENSE_CATEGORY_LABEL[c]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="For a campaign" htmlFor="edl" optional>
            <NativeSelect id="edl" value={v.dealId} onChange={(e) => set("dealId", e.target.value)}>
              <option value="">General business</option>
              {deals.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Total paid" htmlFor="ea" hint="Including GST.">
            <MoneyInput id="ea" value={v.amount} onChange={(p) => set("amount", p)} />
          </Field>
          <Field
            label="GST in it"
            htmlFor="eg"
            hint={
              <button
                type="button"
                className="hover:text-foreground underline underline-offset-2"
                onClick={() => v.amount && set("gstAmount", Math.round((v.amount * 18) / 118))}
              >
                18% included? Fill it in
              </button>
            }
          >
            <MoneyInput id="eg" value={v.gstAmount} onChange={(p) => set("gstAmount", p)} />
          </Field>
          <Field label="What for" htmlFor="eds" optional className="sm:col-span-2">
            <Input id="eds" value={v.description} onChange={(e) => set("description", e.target.value)} placeholder="Ring light for studio" />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await saveExpense({
                  id: v.id,
                  spentOn: v.spentOn,
                  category: v.category,
                  vendor: v.vendor,
                  description: v.description || null,
                  amount: v.amount ?? 0,
                  gstAmount: v.gstAmount ?? 0,
                  dealId: v.dealId || null,
                });
                if (!res.ok) return void toast.error(res.error);
                toast.success(v.id ? "Expense saved" : "Expense added");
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

export function AddExpenseButton({
  deals,
  today,
  autoOpen = false,
}: {
  deals: { id: string; label: string }[];
  today: string;
  autoOpen?: boolean;
}) {
  const [open, setOpen] = useState(autoOpen);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus /> Add expense
      </Button>
      {open && (
        <ExpenseDialog
          deals={deals}
          today={today}
          onClose={() => setOpen(false)}
          initial={{ spentOn: today, category: "EQUIPMENT", vendor: "", description: "", amount: null, gstAmount: 0, dealId: "" }}
        />
      )}
    </>
  );
}

export function ExpenseRowMenu({ value, deals, today }: { value: ExpenseValues; deals: { id: string; label: string }[]; today: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="Expense actions" disabled={pending} className="text-muted-foreground hover:bg-accent hover:text-foreground grid size-8 place-items-center rounded-md">
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuItem onClick={() => setEditing(true)}>
            <Pencil /> Edit
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-destructive data-highlighted:text-destructive"
            onClick={() => {
              if (!confirm("Delete this expense?")) return;
              start(async () => {
                const res = await deleteExpense(value.id!);
                if (!res.ok) toast.error(res.error);
                else router.refresh();
              });
            }}
          >
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {editing && <ExpenseDialog initial={value} deals={deals} today={today} onClose={() => setEditing(false)} />}
    </>
  );
}
