"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Ban, BellRing, Check, Copy, Download, FileCheck2, Link2, Loader2, Mail, MoreHorizontal, Pencil, Send, Trash2 } from "lucide-react";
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
import { WhatsAppIcon } from "@/app/c/[handle]/wa-icon";
import { whatsappLink } from "@/lib/whatsapp";
import { RecordPaymentButton, type PayableOption } from "../../payments/record-payment";
import { cancelInvoice, deleteDraft, emailInvoice, issueDraft, markSent, sendNudge } from "../actions";
import { APP_NAME } from "@/lib/brand";

const splitEmails = (s: string) =>
  s
    .split(/[,;\s]+/)
    .map((x) => x.trim())
    .filter(Boolean);

const mailtoHref = (to: string, subject: string, body: string) =>
  `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function InvoiceActions({
  id,
  status,
  number,
  paid,
  ready,
  canWrite,
  email,
  billingEmail,
  phone,
  defaultEmail,
  share,
  nudge,
  payable,
  today,
}: {
  id: string;
  status: string;
  number: string | null;
  paid: boolean;
  /** Issued but not sent, shared or opened yet: Send is the next step. */
  ready: boolean;
  canWrite: boolean;
  email: { configured: boolean; allowed: boolean };
  billingEmail: string | null;
  /** The brand contact's phone, for WhatsApp. */
  phone: string | null;
  /** The email that goes out from the app, with the PDF attached. */
  defaultEmail: { subject: string; message: string };
  /** The brand link, and a message that carries it (for WhatsApp and the mail app). */
  share: { link: string; message: string } | null;
  nudge: { subject: string; body: string } | null;
  payable: PayableOption[];
  today: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [sendOpen, setSendOpen] = useState(false);
  const [nudgeOpen, setNudgeOpen] = useState(false);
  const canEmail = email.configured && email.allowed;
  // Only a plan limit is worth mentioning; a server without email just offers the other ways.
  const proNote = email.configured && !email.allowed;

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

  const open = canWrite && status !== "CANCELLED";
  const pdfHref = `/api/invoices/${id}/pdf?download=1`;
  const sendButton = open && (
    <Button onClick={() => setSendOpen(true)} disabled={pending} variant={ready || paid || payable.length === 0 ? "default" : "outline"}>
      <Send /> {ready ? "Send to brand" : "Send again"}
    </Button>
  );

  return (
    <div className="flex flex-wrap gap-2">
      <Button render={<a href={pdfHref} />} variant="outline">
        <Download /> PDF
      </Button>
      {/* The primary action sits last: Send until the brand has it, then Record payment. */}
      {ready || payable.length === 0 ? (
        <>
          {open && !paid && <RecordPaymentButton options={payable} today={today} />}
          {sendButton}
        </>
      ) : (
        <>
          {sendButton}
          {open && !paid && <RecordPaymentButton options={payable} today={today} variant="default" />}
        </>
      )}
      {open && (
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
      )}

      {sendOpen &&
        (canEmail ? (
          <ComposeDialog
            title={`Send ${number}`}
            description="The PDF is attached, with a link where they can view and pay. Replies go straight to you, and you're copied."
            defaultTo={billingEmail ?? ""}
            defaultSubject={defaultEmail.subject}
            defaultMessage={defaultEmail.message}
            onClose={() => setSendOpen(false)}
            onSend={(to, cc, subject, message) => emailInvoice(id, { to, cc, subject, message })}
            sentLabel="Invoice sent"
            share={share ? { link: share.link, message: share.message, phone, onShared: status === "ISSUED" ? () => markSent(id) : undefined } : undefined}
          />
        ) : (
          <ShareDialog
            title={`Send ${number}`}
            description={
              share
                ? "Send the brand this link. They can view the invoice, download the PDF and pay by UPI or bank transfer, and you'll see when they open it."
                : "Download the PDF and send it to the brand yourself."
            }
            link={share?.link ?? null}
            defaultTo={billingEmail ?? ""}
            subject={defaultEmail.subject}
            defaultMessage={share?.message ?? defaultEmail.message}
            phone={phone}
            pdfHref={pdfHref}
            proNote={proNote}
            onShared={status === "ISSUED" ? () => markSent(id) : undefined}
            onClose={() => setSendOpen(false)}
          />
        ))}
      {nudgeOpen &&
        nudge &&
        (canEmail ? (
          <ComposeDialog
            title="Payment reminder"
            description="Polite, specific, and it mentions the MSME rule when you're registered."
            defaultTo={billingEmail ?? ""}
            defaultSubject={nudge.subject}
            defaultMessage={nudge.body}
            onClose={() => setNudgeOpen(false)}
            onSend={(to, _cc, subject, message) => sendNudge(id, { to, subject, message })}
            sentLabel="Reminder sent"
          />
        ) : (
          <ShareDialog
            title="Payment reminder"
            description="Polite, specific, and it mentions the MSME rule when you're registered. Send it on WhatsApp or from your mail app."
            link={null}
            defaultTo={billingEmail ?? ""}
            subject={nudge.subject}
            defaultMessage={nudge.body}
            phone={phone}
            proNote={proNote}
            onClose={() => setNudgeOpen(false)}
          />
        ))}
    </div>
  );
}

/** Marks the invoice sent the first time it's shared from a dialog. */
function useMarkOnce(onShared?: () => Promise<{ ok: boolean; error?: string }>) {
  const router = useRouter();
  const done = useRef(false);
  return () => {
    if (!onShared || done.current) return;
    done.current = true;
    void onShared().then((res) => {
      if (res.ok) {
        toast.success("Marked as sent");
        router.refresh();
      } else {
        done.current = false;
      }
    });
  };
}

function PlanNote() {
  return (
    <p className="text-muted-foreground text-xs leading-relaxed">
      Emailing from {APP_NAME} with the PDF attached is part of Pro.{" "}
      <Link href="/settings/billing" className="text-foreground font-semibold underline underline-offset-2">
        See plans
      </Link>
    </p>
  );
}

function LinkBox({ link, onCopied }: { link: string; onCopied: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="bg-muted/50 flex items-center gap-2 rounded-xl border p-1.5 pl-3">
      <Link2 className="text-muted-foreground size-4 shrink-0" />
      <span className="figure min-w-0 flex-1 truncate text-sm" title={link}>
        {link}
      </span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={async () => {
          if (!(await copyText(link))) return void toast.error("Couldn't copy. Select the link and copy it by hand.");
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
          onCopied();
        }}
      >
        {copied ? <Check className="text-paid-ink" /> : <Copy />}
        <span aria-live="polite">{copied ? "Copied" : "Copy link"}</span>
      </Button>
    </div>
  );
}

/** For when the app can't email for you: the link, the message, and every way to send them. */
function ShareDialog({
  title,
  description,
  link,
  defaultTo,
  subject,
  defaultMessage,
  phone,
  pdfHref,
  proNote,
  onShared,
  onClose,
}: {
  title: string;
  description: string;
  link: string | null;
  defaultTo: string;
  subject: string;
  defaultMessage: string;
  phone: string | null;
  pdfHref?: string;
  proNote: boolean;
  onShared?: () => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}) {
  const [message, setMessage] = useState(defaultMessage);
  const [to, setTo] = useState(defaultTo);
  const shared = useMarkOnce(onShared);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {/* min-w-0: the message box sizes to its text, and a long link would widen the dialog past a phone screen. */}
        <div className="grid min-w-0 grid-cols-1 gap-4">
          {link && <LinkBox link={link} onCopied={shared} />}
          <Field label="Message" htmlFor="smsg" hint="Edit it if you like. WhatsApp and your mail app open with this text.">
            <Textarea id="smsg" rows={8} value={message} onChange={(e) => setMessage(e.target.value)} className="leading-relaxed" />
          </Field>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button
              variant="whatsapp"
              render={<a href={whatsappLink(message, phone)} target="_blank" rel="noopener noreferrer" />}
              onClick={shared}
            >
              <WhatsAppIcon className="size-4" /> Send on WhatsApp
            </Button>
            <Button
              variant="outline"
              onClick={async () => {
                if (!(await copyText(message))) return void toast.error("Couldn't copy the message");
                toast.success("Message copied");
                shared();
              }}
            >
              <Copy /> Copy message
            </Button>
          </div>
          <div className="space-y-2 rounded-xl border p-3">
            <Field label="Email it from your mail app" htmlFor="sto" optional>
              <Input id="sto" type="email" multiple value={to} onChange={(e) => setTo(e.target.value)} placeholder="accounts@brand.com" />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" render={<a href={mailtoHref(to, subject, message)} />} onClick={shared}>
                <Mail /> Open mail app
              </Button>
              {pdfHref && (
                <Button variant="ghost" size="sm" render={<a href={pdfHref} />}>
                  <Download /> Download PDF to attach
                </Button>
              )}
            </div>
          </div>
          {proNote && <PlanNote />}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Email sent from the app, with the share options underneath. */
function ComposeDialog({
  title,
  description,
  defaultTo,
  defaultSubject,
  defaultMessage,
  onClose,
  onSend,
  sentLabel,
  share,
}: {
  title: string;
  description?: string;
  defaultTo: string;
  defaultSubject: string;
  defaultMessage: string;
  onClose: () => void;
  onSend: (to: string[], cc: string[], subject: string, message: string) => Promise<{ ok: boolean; error?: string }>;
  sentLabel: string;
  share?: { link: string; message: string; phone: string | null; onShared?: () => Promise<{ ok: boolean; error?: string }> };
}) {
  const router = useRouter();
  const [to, setTo] = useState(defaultTo);
  const [cc, setCc] = useState("");
  const [subject, setSubject] = useState(defaultSubject);
  const [message, setMessage] = useState(defaultMessage);
  const [pending, start] = useTransition();
  const shared = useMarkOnce(share?.onShared);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div className="grid min-w-0 grid-cols-1 gap-4">
          <Field label="To" htmlFor="cto" hint="Separate addresses with commas.">
            <Input id="cto" type="email" multiple value={to} onChange={(e) => setTo(e.target.value)} placeholder="accounts@brand.com" />
          </Field>
          <Field label="Cc" htmlFor="ccc" optional>
            <Input id="ccc" value={cc} onChange={(e) => setCc(e.target.value)} placeholder="manager@agency.com" />
          </Field>
          <Field label="Subject" htmlFor="csub">
            <Input id="csub" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </Field>
          <Field label="Message" htmlFor="cmsg">
            <Textarea id="cmsg" rows={9} value={message} onChange={(e) => setMessage(e.target.value)} className="leading-relaxed" />
          </Field>
          {share && (
            <div className="space-y-2 border-t pt-4">
              <div className="text-sm font-semibold">Or share the link yourself</div>
              <LinkBox link={share.link} onCopied={shared} />
              <Button
                variant="whatsapp"
                size="sm"
                render={<a href={whatsappLink(share.message, share.phone)} target="_blank" rel="noopener noreferrer" />}
                onClick={shared}
              >
                <WhatsAppIcon className="size-4" /> Send on WhatsApp
              </Button>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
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
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
