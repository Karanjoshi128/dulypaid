"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Ban, BellRing, Copy, Download, FileCheck2, Loader2, Lock, Mail, MoreHorizontal, Pencil, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field } from "@/components/form";
import { RecordPaymentButton, type PayableOption } from "../../payments/record-payment";
import { cancelInvoice, deleteDraft, emailInvoice, issueDraft, markSent, sendNudge } from "../actions";
import { APP_NAME } from "@/lib/brand";

const splitEmails = (s: string) =>
  s
    .split(/[,;\s]+/)
    .map((x) => x.trim())
    .filter(Boolean);

export function InvoiceActions({
  id,
  status,
  number,
  paid,
  canWrite,
  email,
  billingEmail,
  defaultEmail,
  nudge,
  payable,
  today,
}: {
  id: string;
  status: string;
  number: string | null;
  paid: boolean;
  canWrite: boolean;
  email: { configured: boolean; allowed: boolean };
  billingEmail: string | null;
  defaultEmail: { subject: string; message: string };
  nudge: { subject: string; body: string } | null;
  payable: PayableOption[];
  today: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [sendOpen, setSendOpen] = useState(false);
  const [nudgeOpen, setNudgeOpen] = useState(false);
  const canEmail = email.configured && email.allowed;

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done?: string) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return void toast.error(res.error ?? "Something went wrong");
      if (done) toast.success(done);
      router.refresh();
    });

  if (status === "DRAFT") {
    return (
      <div className="flex flex-wrap gap-2">
        {canWrite && (
          <>
            <Button render={<Link href={`/invoices/${id}/edit`} />} variant="outline">
              <Pencil /> Edit
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Delete draft"
              disabled={pending}
              onClick={() => {
                if (!confirm("Delete this draft?")) return;
                start(async () => {
                  const res = await deleteDraft(id);
                  if (!res.ok) return void toast.error(res.error);
                  router.push("/invoices");
                });
              }}
            >
              <Trash2 />
            </Button>
            <Button disabled={pending} onClick={() => run(() => issueDraft(id), "Invoice issued")}>
              {pending ? <Loader2 className="animate-spin" /> : <FileCheck2 />} Issue invoice
            </Button>
          </>
        )}
        <Button render={<a href={`/api/invoices/${id}/pdf`} target="_blank" rel="noopener" />} variant="ghost">
          Preview PDF
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button render={<a href={`/api/invoices/${id}/pdf?download=1`} />} variant="outline">
        <Download /> PDF
      </Button>
      {canWrite && status !== "CANCELLED" && (
        <>
          {!paid && <RecordPaymentButton options={payable} today={today} />}
          <Button onClick={() => setSendOpen(true)} disabled={pending}>
            <Send /> {status === "SENT" ? "Send again" : "Send to brand"}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="More" />}>
              <MoreHorizontal />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {!paid && nudge && (
                <DropdownMenuItem onClick={() => setNudgeOpen(true)}>
                  <BellRing /> Payment reminder
                </DropdownMenuItem>
              )}
              {status === "ISSUED" && (
                <DropdownMenuItem onClick={() => run(() => markSent(id), "Marked as sent")}>
                  <Mail /> Mark as sent
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive data-highlighted:text-destructive"
                onClick={() => {
                  const reason = prompt(`Cancel ${number}? Its number stays used, as GST requires. Reason (optional):`);
                  if (reason === null) return;
                  run(() => cancelInvoice(id, reason), "Invoice cancelled");
                }}
              >
                <Ban /> Cancel invoice
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      )}

      {sendOpen && (
        <ComposeDialog
          title={`Send ${number}`}
          description={canEmail ? "The PDF is attached. Replies go straight to you, and you're copied." : undefined}
          defaultTo={billingEmail ?? ""}
          defaultSubject={defaultEmail.subject}
          defaultMessage={defaultEmail.message}
          canEmail={canEmail}
          blocked={!email.configured ? "Email isn't set up on this deployment yet." : !email.allowed ? `Sending from ${APP_NAME} is a Pro feature.` : null}
          onClose={() => setSendOpen(false)}
          onSend={(to, cc, subject, message) => emailInvoice(id, { to, cc, subject, message })}
          fallback={{
            label: "Download the PDF and mark as sent",
            run: () => {
              window.open(`/api/invoices/${id}/pdf?download=1`, "_blank");
              run(() => markSent(id), "Marked as sent");
            },
          }}
          sentLabel="Invoice sent"
        />
      )}
      {nudgeOpen && nudge && (
        <ComposeDialog
          title="Payment reminder"
          description="Polite, specific, and it mentions the MSME rule when you're registered."
          defaultTo={billingEmail ?? ""}
          defaultSubject={nudge.subject}
          defaultMessage={nudge.body}
          canEmail={canEmail}
          blocked={!email.configured ? "Email isn't set up on this deployment yet." : !email.allowed ? `Sending from ${APP_NAME} is a Pro feature.` : null}
          onClose={() => setNudgeOpen(false)}
          onSend={(to, _cc, subject, message) => sendNudge(id, { to, subject, message })}
          sentLabel="Reminder sent"
        />
      )}
    </div>
  );
}

function ComposeDialog({
  title,
  description,
  defaultTo,
  defaultSubject,
  defaultMessage,
  canEmail,
  blocked,
  onClose,
  onSend,
  fallback,
  sentLabel,
}: {
  title: string;
  description?: string;
  defaultTo: string;
  defaultSubject: string;
  defaultMessage: string;
  canEmail: boolean;
  blocked: string | null;
  onClose: () => void;
  onSend: (to: string[], cc: string[], subject: string, message: string) => Promise<{ ok: boolean; error?: string }>;
  fallback?: { label: string; run: () => void };
  sentLabel: string;
}) {
  const router = useRouter();
  const [to, setTo] = useState(defaultTo);
  const [cc, setCc] = useState("");
  const [subject, setSubject] = useState(defaultSubject);
  const [message, setMessage] = useState(defaultMessage);
  const [pending, start] = useTransition();
  const mailto = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {blocked && (
          <div className="bg-muted/60 text-muted-foreground flex items-start gap-2 rounded-xl px-3.5 py-3 text-xs leading-relaxed">
            <Lock className="mt-0.5 size-3.5 shrink-0" />
            <span>{blocked} You can copy the text or open it in your own mail app.</span>
          </div>
        )}
        <div className="grid gap-4">
          <Field label="To" htmlFor="cto" hint="Separate addresses with commas.">
            <Input id="cto" type="email" multiple value={to} onChange={(e) => setTo(e.target.value)} placeholder="accounts@brand.com" />
          </Field>
          {canEmail && (
            <Field label="Cc" htmlFor="ccc" optional>
              <Input id="ccc" value={cc} onChange={(e) => setCc(e.target.value)} placeholder="manager@agency.com" />
            </Field>
          )}
          <Field label="Subject" htmlFor="csub">
            <Input id="csub" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </Field>
          <Field label="Message" htmlFor="cmsg">
            <Textarea id="cmsg" rows={9} value={message} onChange={(e) => setMessage(e.target.value)} className="leading-relaxed" />
          </Field>
        </div>
        <DialogFooter className="sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                void navigator.clipboard.writeText(`${subject}\n\n${message}`);
                toast.success("Copied");
              }}
            >
              <Copy /> Copy
            </Button>
            <Button variant="ghost" render={<a href={mailto} />}>
              <Mail /> Mail app
            </Button>
          </div>
          {canEmail ? (
            <Button
              disabled={pending || !to.trim()}
              onClick={() =>
                start(async () => {
                  const res = await onSend(splitEmails(to), splitEmails(cc), subject, message);
                  if (!res.ok) return void toast.error(res.error ?? "Couldn't send");
                  toast.success(sentLabel);
                  onClose();
                  router.refresh();
                })
              }
            >
              {pending ? <Loader2 className="animate-spin" /> : <Send />} Send
            </Button>
          ) : fallback ? (
            <Button
              onClick={() => {
                fallback.run();
                onClose();
              }}
            >
              {fallback.label}
            </Button>
          ) : (
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
