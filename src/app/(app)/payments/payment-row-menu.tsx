"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { deletePayment } from "./actions";
import { PaymentDialog, type PayableOption, type PaymentDraft } from "./record-payment";

export function PaymentRowMenu({
  option,
  draft,
  today,
}: {
  option: PayableOption;
  draft: PaymentDraft;
  today: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Payment actions"
          disabled={pending}
          className="text-muted-foreground hover:bg-accent hover:text-foreground grid size-8 place-items-center rounded-md"
        >
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onClick={() => setEditing(true)}>
            <Pencil /> Edit
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-destructive data-highlighted:text-destructive"
            onClick={() => {
              if (!confirm("Delete this payment? The invoice goes back to unpaid for this amount.")) return;
              start(async () => {
                const res = await deletePayment(draft.id!);
                if (!res.ok) return void toast.error(res.error);
                toast.success("Payment deleted");
                router.refresh();
              });
            }}
          >
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {editing && <PaymentDialog open onOpenChange={setEditing} options={[option]} today={today} editing={draft} />}
    </>
  );
}
