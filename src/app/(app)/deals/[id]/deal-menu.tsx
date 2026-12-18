"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRightLeft, MoreHorizontal, Pencil, Trash2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { STAGE_LABEL, STAGES } from "@/lib/labels";
import { deleteDeal, setDealStage } from "../actions";

export function DealMenu({ dealId, stage, className }: { dealId: string; stage: string; className?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="More actions" disabled={pending} className={className} />}>
        <MoreHorizontal />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem render={<Link href={`/deals/${dealId}/edit`} />}>
          <Pencil /> Edit deal
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <ArrowRightLeft /> Move to stage
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuGroup>
              <DropdownMenuLabel>Stage</DropdownMenuLabel>
              {STAGES.filter((s) => s !== stage && s !== "LOST").map((s) => (
                <DropdownMenuItem
                  key={s}
                  onClick={() =>
                    start(async () => {
                      const res = await setDealStage(dealId, s);
                      if (!res.ok) toast.error(res.error);
                      else router.refresh();
                    })
                  }
                >
                  {STAGE_LABEL[s]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        {stage !== "LOST" && (
          <DropdownMenuItem
            onClick={() => {
              const reason = prompt("Why didn't it happen? (optional)") ?? undefined;
              start(async () => {
                const res = await setDealStage(dealId, "LOST", reason);
                if (!res.ok) toast.error(res.error);
                else router.refresh();
              });
            }}
          >
            <XCircle /> Mark as lost
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-destructive data-highlighted:text-destructive"
          onClick={() => {
            if (!confirm("Delete this deal? Its deliverables, files and activity go with it.")) return;
            start(async () => {
              const res = await deleteDeal(dealId);
              if (!res.ok) return void toast.error(res.error);
              toast.success("Deal deleted");
              router.push("/deals");
            });
          }}
        >
          <Trash2 /> Delete deal
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
