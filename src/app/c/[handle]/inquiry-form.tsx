"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Script from "next/script";
import { CheckCircle2, ChevronDown, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/form";
import { submitInquiry } from "./actions";

declare global {
  interface Window {
    turnstile?: { render: (el: HTMLElement, opts: { sitekey: string; callback: (t: string) => void }) => void };
  }
}

/** Labels in the form are bold, like the rest of the kit. */
const L = ({ children }: { children: React.ReactNode }) => <span className="font-bold">{children}</span>;

const BUDGETS = ["Under ₹25,000", "₹25,000 to ₹50,000", "₹50,000 to ₹1 lakh", "₹1 lakh to ₹3 lakh", "Above ₹3 lakh", "Barter / product only", "Not sure yet"];

export function InquiryForm({ handle, name, turnstileKey }: { handle: string; name: string; turnstileKey?: string }) {
  const [startedAt] = useState(() => Date.now());
  const [v, setV] = useState({ name: "", email: "", company: "", budget: "", message: "", website: "" });
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [token, setToken] = useState<string | undefined>();
  const [pending, start] = useTransition();
  const widget = useRef<HTMLDivElement>(null);
  const set = <K extends keyof typeof v>(k: K, val: string) => setV((s) => ({ ...s, [k]: val }));

  useEffect(() => {
    if (!turnstileKey) return;
    const t = setInterval(() => {
      if (window.turnstile && widget.current && !widget.current.hasChildNodes()) {
        window.turnstile.render(widget.current, { sitekey: turnstileKey, callback: setToken });
        clearInterval(t);
      }
    }, 300);
    return () => clearInterval(t);
  }, [turnstileKey]);

  if (sent) {
    return (
      <div role="status" className="bg-paid/10 dark:bg-paid/14 flex items-start gap-3 rounded-[16px] p-5">
        <CheckCircle2 className="text-paid-ink mt-0.5 size-5 shrink-0" />
        <div>
          <p className="font-bold">Sent. Thank you.</p>
          <p className="text-muted-foreground mt-1 text-sm">{name} has your message and will reply to {v.email}.</p>
        </div>
      </div>
    );
  }

  return (
    <form
      className="@container space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const res = await submitInquiry({ handle, ...v, startedAt, turnstileToken: token });
          if (!res.ok) setError(res.error);
          else setSent(true);
        });
      }}
    >
      {turnstileKey && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />}
      <div className="grid gap-4 @md:grid-cols-2">
        <Field label={<L>Your name</L>} htmlFor="qn">
          <Input id="qn" required autoComplete="name" value={v.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label={<L>Work email</L>} htmlFor="qe">
          <Input id="qe" type="email" required autoComplete="email" value={v.email} onChange={(e) => set("email", e.target.value)} />
        </Field>
        <Field label={<L>Brand or agency</L>} htmlFor="qc">
          <Input id="qc" required autoComplete="organization" value={v.company} onChange={(e) => set("company", e.target.value)} />
        </Field>
        <Field label={<L>Budget</L>} htmlFor="qb" optional>
          <div className="relative">
            <select
              id="qb"
              value={v.budget}
              onChange={(e) => set("budget", e.target.value)}
              className="border-input bg-card focus-visible:border-ring focus-visible:ring-ring/15 dark:bg-[color-mix(in_srgb,var(--card),rgb(255_240_225)_5%)] h-10 w-full min-w-0 appearance-none truncate rounded-[12px] border-[1.5px] py-1 pr-9 pl-3 text-base transition-[color,border-color,box-shadow] outline-none hover:border-[color-mix(in_oklch,var(--input),var(--foreground)_12%)] focus-visible:ring-4 md:text-sm"
            >
              <option value="">Prefer not to say</option>
              {BUDGETS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2" />
          </div>
        </Field>
      </div>
      <Field label={<L>About the campaign</L>} htmlFor="qm" hint="Deliverables, timelines and anything else that helps.">
        <Textarea id="qm" required rows={5} minLength={20} value={v.message} onChange={(e) => set("message", e.target.value)} />
      </Field>
      {/* Honeypot: hidden from people, irresistible to bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" value={v.website} onChange={(e) => set("website", e.target.value)} />
        </label>
      </div>
      {turnstileKey && <div ref={widget} />}
      {error && <p className="text-late-ink text-sm">{error}</p>}
      <Button type="submit" variant="brand" size="xl" disabled={pending} className="border-foreground pop-press shadow-pop h-14 w-full border-2 text-[1.0625rem]">
        {pending ? <Loader2 className="animate-spin" /> : <Send />}
        Send inquiry
      </Button>
    </form>
  );
}
