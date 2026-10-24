"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { NativeSelect } from "@/components/form";
import { setComp } from "./actions";

export function CompSelect({ workspaceId, comped }: { workspaceId: string; comped: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <NativeSelect
      aria-label="Complimentary Pro"
      disabled={pending}
      value=""
      className="w-36"
      onChange={(e) => {
        const days = Number(e.target.value);
        if (Number.isNaN(days)) return;
        start(async () => {
          const res = await setComp(workspaceId, days);
          if (!res.ok) return void toast.error(res.error);
          toast.success(days ? `Pro for ${days} days` : "Comp removed");
          router.refresh();
        });
      }}
    >
      <option value="" disabled>
        {comped ? "Comped" : "Comp Pro…"}
      </option>
      <option value="30">30 days</option>
      <option value="90">90 days</option>
      <option value="365">1 year</option>
      {comped && <option value="0">Remove comp</option>}
    </NativeSelect>
  );
}
