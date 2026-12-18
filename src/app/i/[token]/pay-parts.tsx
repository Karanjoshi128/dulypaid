"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { markPaid } from "./actions";

export { CopyField } from "@/components/copy-field";

export function PaidForm({ token }: { token: string }) {
  const [open, setOpen] = useState(false);
  const [ref, setRef] = useState("");
  const [state, setState] = useState<"idle" | "done" | "error">("idle");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (state === "done") {
    return (
      <div className="bg-paid/12 text-paid-ink rounded-[22px] p-5 text-sm font-semibold" role="status">
        Thanks! The creator has been told. They&apos;ll confirm once it reaches their account.
      </div>
    );
  }

  return (
    <div className="bg-card rounded-[22px] border-[1.5px] border-dashed p-5">
      {!open ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold">Already paid?</p>
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
            Let them know
          </Button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await markPaid(token, ref);
              if (r.ok) setState("done");
              else {
                setState("error");
                setMsg(r.error ?? "That didn't go through. Try again.");
              }
            });
          }}
          className="space-y-3"
        >
          <label htmlFor="utr" className="block text-sm font-bold">
            Payment reference <span className="text-muted-foreground font-semibold">(UTR or UPI ref, optional)</span>
          </label>
          <Input id="utr" value={ref} onChange={(e) => setRef(e.target.value)} maxLength={60} autoComplete="off" placeholder="e.g. 412345678901" />
          {state === "error" && msg && (
            <p className="text-destructive text-sm font-semibold" role="alert">
              {msg}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" variant="default" disabled={pending}>
              {pending ? "Sending…" : "Mark as paid"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
