"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ChevronDown, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { parseBrief, type ParsedBrief } from "./brief-actions";

export type { ParsedBrief };

/** "Paste the brand's email": an AI read of the brief fills the form for review. */
export function BriefImport({ onParsed }: { onParsed: (p: ParsedBrief) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [pending, start] = useTransition();

  return (
    <section className="bg-brand/[0.07] dark:bg-brand/[0.08] border-brand/35 relative overflow-hidden rounded-[22px] border-[1.5px] border-dashed">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="focus-visible:ring-ring/45 relative flex w-full items-center gap-3.5 rounded-[22px] p-5 text-left outline-none focus-visible:ring-3 sm:px-6"
      >
        <span aria-hidden className="bg-brand text-brand-foreground grid size-10 shrink-0 -rotate-6 place-items-center rounded-[12px]">
          <Sparkles className="size-[1.125rem]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="font-display block text-[1.1875rem] leading-tight font-semibold tracking-[-0.015em]">Paste the brand&apos;s email</span>
          <span className="text-muted-foreground mt-0.5 block text-[0.8125rem] font-medium">
            We&apos;ll read the fee, deliverables, dates and terms, and fill the form for you to check.
          </span>
        </span>
        <ChevronDown className={cn("text-muted-foreground size-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="relative space-y-3 px-5 pb-5 sm:px-6">
          <Textarea
            rows={8}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={"Hi! We'd love to collaborate on our Diwali campaign.\nBrand: Glowkind\nDeliverables: 1 Reel + 2 Stories\nFee: ₹1,00,000 (inclusive of taxes)\nGo-live: 2 Nov\nPayment: 45 days from go-live…"}
            className="bg-card max-h-80 font-mono text-xs leading-relaxed"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted-foreground text-xs font-medium">Nothing is saved until you add the deal.</p>
            <Button
              type="button"
              disabled={pending || text.trim().length < 40}
              onClick={() =>
                start(async () => {
                  const res = await parseBrief(text);
                  if (!res.ok) return void toast.error(res.error);
                  onParsed(res.data);
                  setOpen(false);
                  toast.success("Form filled from the brief. Check the numbers before saving.");
                })
              }
            >
              {pending ? <Loader2 className="animate-spin" /> : <Sparkles />}
              {pending ? "Reading…" : "Fill the form"}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
