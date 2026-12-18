"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CopyField({
  label,
  value,
  mono,
  copy = true,
  className,
}: {
  label: string;
  value: string;
  mono?: boolean;
  copy?: boolean;
  className?: string;
}) {
  const [done, setDone] = useState(false);
  return (
    <div className={cn("bg-background flex items-center gap-3 rounded-xl px-3 py-2", className)}>
      <div className="min-w-0 flex-1">
        <div className="text-muted-foreground text-[0.6875rem] font-bold tracking-[0.06em] uppercase">{label}</div>
        <div className={cn("truncate text-[0.9375rem] font-semibold", mono && "figure tracking-wide")}>{value}</div>
      </div>
      {copy && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Copy ${label}`}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setDone(true);
              setTimeout(() => setDone(false), 1600);
            } catch {
              /* clipboard blocked: the value is visible to copy by hand */
            }
          }}
        >
          {done ? <Check className="text-paid-ink" /> : <Copy />}
          <span aria-live="polite">{done ? "Copied" : "Copy"}</span>
        </Button>
      )}
    </div>
  );
}
