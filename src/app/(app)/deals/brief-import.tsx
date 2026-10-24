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
    <section className="bg-card relative overflow-hidden rounded-2xl border">
      <div aria-hidden className="bg-ruled pointer-events-none absolute inset-0 opacity-60 mask-[linear-gradient(to_left,black,transparent_60%)]" />
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="relative flex w-full items-center gap-3 p-5 text-left sm:px-6"
      >
        <span className="bg-brand/10 text-brand grid size-9 shrink-0 place-items-center rounded-xl">
          <Sparkles className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.9375rem] font-semibold tracking-tight">Paste the brand&apos;s email</span>
          <span className="text-muted-foreground block text-xs">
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
            className="max-h-80 font-mono text-xs leading-relaxed"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted-foreground text-xs">Nothing is saved until you add the deal.</p>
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
