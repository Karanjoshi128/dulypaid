"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Script from "next/script";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, NativeSelect } from "@/components/form";
import { submitInquiry } from "./actions";

declare global {
  interface Window {
    turnstile?: { render: (el: HTMLElement, opts: { sitekey: string; callback: (t: string) => void }) => void };
  }
}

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
      <div className="bg-paid/[0.07] flex items-start gap-3 rounded-2xl border border-[color-mix(in_oklch,var(--paid)_30%,transparent)] p-5">
        <CheckCircle2 className="text-paid mt-0.5 size-5 shrink-0" />
        <div>
          <p className="font-medium">Sent. Thank you.</p>
          <p className="text-muted-foreground mt-1 text-sm">{name} has your message and will reply to {v.email}.</p>
        </div>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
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
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" htmlFor="qn">
          <Input id="qn" required autoComplete="name" value={v.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Work email" htmlFor="qe">
          <Input id="qe" type="email" required autoComplete="email" value={v.email} onChange={(e) => set("email", e.target.value)} />
        </Field>
        <Field label="Brand or agency" htmlFor="qc">
          <Input id="qc" required autoComplete="organization" value={v.company} onChange={(e) => set("company", e.target.value)} />
        </Field>
        <Field label="Budget" htmlFor="qb" optional>
          <NativeSelect id="qb" value={v.budget} onChange={(e) => set("budget", e.target.value)}>
            <option value="">Prefer not to say</option>
            {BUDGETS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <Field label="About the campaign" htmlFor="qm" hint="Deliverables, timelines and anything else that helps.">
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
      <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
        {pending ? <Loader2 className="animate-spin" /> : <Send />}
        Send inquiry
      </Button>
    </form>
  );
}
