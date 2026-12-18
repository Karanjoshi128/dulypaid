// The words of a payment follow-up. Polite, specific, and firm when late.

import { diffDays, formatDay } from "@/lib/dates";
import { formatINR, formatPercent } from "@/lib/money";
import { msmeAnnualBps, msmeInterest } from "@/lib/msme";

export function nudgeDraft(opts: {
  contactName: string | null;
  senderName: string;
  number: string;
  campaign: string | null;
  outstanding: number;
  dueOn: string | null;
  today: string;
  msme: { enabled: boolean; udyam: string | null; bankRateBps: number };
  /** Brand-facing invoice page (/i/<token>), when there is one. */
  link?: string | null;
}): { subject: string; body: string } {
  const hi = opts.contactName ? `Hi ${opts.contactName.split(" ")[0]},` : "Hi,";
  const what = `invoice ${opts.number}${opts.campaign ? ` for ${opts.campaign}` : ""} (${formatINR(opts.outstanding)})`;
  const late = opts.dueOn ? diffDays(opts.today, opts.dueOn) : 0;

  if (!opts.dueOn || late < 0) {
    return {
      subject: `Payment for invoice ${opts.number}${opts.dueOn ? `, due ${formatDay(opts.dueOn)}` : ""}`,
      body: [
        hi,
        `Hope you're doing well. A quick heads-up that ${what} is due${opts.dueOn ? ` on ${formatDay(opts.dueOn)}` : " soon"}. Just making sure it's in your upcoming payment run.`,
        opts.link
          ? `The invoice, with UPI and bank details, is here: ${opts.link}`
          : "The bank details are on the invoice. Happy to resend it if that helps.",
        `Thanks,\n${opts.senderName}`,
      ].join("\n\n"),
    };
  }

  const interest =
    opts.msme.enabled && opts.msme.udyam
      ? msmeInterest(opts.outstanding, opts.dueOn, opts.today, opts.msme.bankRateBps)
      : 0;
  const msmeLine =
    opts.msme.enabled && opts.msme.udyam
      ? `As a registered MSME (${opts.msme.udyam}), payments beyond the agreed terms attract compound interest at ${formatPercent(msmeAnnualBps(opts.msme.bankRateBps))} a year under the MSMED Act${interest > 0 ? `, about ${formatINR(interest)} so far` : ""}. I'd much rather we close this out simply.`
      : null;

  return {
    subject: `Overdue: invoice ${opts.number} (${late} day${late === 1 ? "" : "s"})`,
    body: [
      hi,
      `I hope you're well. ${what[0].toUpperCase()}${what.slice(1)} was due on ${formatDay(opts.dueOn)}, ${late} day${late === 1 ? "" : "s"} ago, and I haven't received it yet.`,
      "Could you share when it will be processed, or let me know if anything is holding it up on your side?",
      ...(opts.link ? [`The invoice, with UPI and bank details, is here: ${opts.link}`] : []),
      ...(msmeLine ? [msmeLine] : []),
      `Thanks,\n${opts.senderName}`,
    ].join("\n\n"),
  };
}
