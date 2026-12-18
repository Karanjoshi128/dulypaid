"use client";

import { useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/form";

/** Period picker (a financial year or all time) and the print button. Hidden when printing. */
export function StatementControls({ fys, current }: { fys: string[]; current: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  return (
    <div className="no-print flex w-full flex-wrap items-center gap-2 sm:w-auto">
      <NativeSelect
        aria-label="Statement period"
        className="w-full min-w-[10.5rem] sm:w-auto"
        value={current}
        disabled={pending}
        onChange={(e) => start(() => router.replace(`${pathname}?fy=${encodeURIComponent(e.target.value)}`, { scroll: false }))}
      >
        {fys.map((fy) => (
          <option key={fy} value={fy}>
            FY {fy}
          </option>
        ))}
        <option value="all">All time</option>
      </NativeSelect>
      <Button onClick={() => window.print()} className="flex-1 sm:flex-none">
        <Printer /> Print / Save as PDF
      </Button>
    </div>
  );
}
