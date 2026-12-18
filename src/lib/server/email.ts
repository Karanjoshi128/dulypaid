import "server-only";
import { UserError } from "@/lib/auth";
import { emailFrom } from "@/lib/brand";
import { features } from "@/lib/env";

export interface EmailMessage {
  to: string | string[];
  cc?: string[];
  replyTo?: string | null;
  subject: string;
  html: string;
  text: string;
  attachments?: { filename: string; content: Buffer }[];
  /** Resend idempotency key, so a retried request never sends twice. */
  idempotencyKey?: string;
}

/** Sends through Resend's REST API. Throws a readable UserError on failure. */
export async function sendEmail(msg: EmailMessage): Promise<{ id: string }> {
  if (!features.email()) throw new UserError("Sending email isn't available right now. Share the invoice link instead.");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      ...(msg.idempotencyKey ? { "Idempotency-Key": msg.idempotencyKey } : {}),
    },
    body: JSON.stringify({
      from: emailFrom(),
      to: Array.isArray(msg.to) ? msg.to : [msg.to],
      cc: msg.cc?.length ? msg.cc : undefined,
      reply_to: msg.replyTo || undefined,
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
      attachments: msg.attachments?.map((a) => ({ filename: a.filename, content: a.content.toString("base64") })),
    }),
  });
  if (!res.ok) {
    let detail = "";
    try {
      const body = (await res.json()) as { message?: string };
      detail = body.message ?? "";
    } catch {
      /* not JSON */
    }
    console.error("[email] send failed", res.status, detail);
    if (res.status === 429) throw new UserError("The daily email limit was reached. Try again tomorrow.");
    throw new UserError(`The email couldn't be sent${detail ? `: ${detail}` : "."}`);
  }
  const body = (await res.json()) as { id: string };
  return { id: body.id };
}
