import "server-only";
import { APP_NAME, WORDMARK, appUrl } from "@/lib/brand";
import { formatDay } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import type { Reminder } from "@/lib/reminders";

export function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Plain text to safe HTML paragraphs. */
export function paragraphs(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px">${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function layout(opts: { preheader: string; heading?: string; body: string; footer?: string }) {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"></head>
<body style="margin:0;background:#f2efe8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#17140f">
<span style="display:none;max-height:0;overflow:hidden">${esc(opts.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2efe8;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fffefb;border:1px solid #e2ddd1;border-radius:14px">
<tr><td style="padding:24px 28px 0 28px">
<div style="font-family:Georgia,'Times New Roman',serif;font-size:22px;letter-spacing:-0.5px"><span style="display:inline-block;width:18px;height:18px;border-radius:5px;background:#ff4f8b;vertical-align:-2px;margin-right:6px"></span>${esc(WORDMARK[0])}<span style="font-style:italic">${esc(WORDMARK[1])}</span></div>
${opts.heading ? `<h1 style="font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:24px;line-height:1.2;margin:18px 0 6px">${opts.heading}</h1>` : ""}
</td></tr>
<tr><td style="padding:14px 28px 26px 28px;font-size:14px;line-height:1.6">${opts.body}</td></tr>
</table>
<p style="font-size:11px;color:#8a8478;margin:16px 0 0;max-width:560px">${opts.footer ?? ""}</p>
</td></tr></table></body></html>`;
}

// ---- Daily digest

const CAT_COLOR: Record<Reminder["category"], string> = {
  OVERDUE: "#b42a1c",
  PAYMENT: "#8a5800",
  TAX: "#2550b5",
  CAMPAIGN: "#17140f",
};

export function digestEmail(opts: {
  firstName: string;
  workspaceName: string;
  today: string;
  reminders: Reminder[];
  manageUrl: string;
}) {
  const rows = opts.reminders
    .slice(0, 25)
    .map((r) => {
      const color = r.severity === "CRITICAL" ? "#b42a1c" : CAT_COLOR[r.category];
      return `<tr><td style="padding:10px 0;border-top:1px solid #eee9de">
<div style="font-size:14px"><strong>${esc(r.subject)}</strong> <span style="color:${color}">· ${esc(r.title)}</span></div>
<div style="font-size:12px;color:#6b655a;margin-top:2px">${esc(r.detail)}</div>
</td></tr>`;
    })
    .join("");
  const more = opts.reminders.length > 25 ? `<p style="color:#6b655a;font-size:12px">And ${opts.reminders.length - 25} more in the app.</p>` : "";
  const html = layout({
    preheader: `${opts.reminders.length} reminders for ${formatDay(opts.today)}`,
    heading: `Your reminders for ${esc(formatDay(opts.today))}`,
    body: `<p style="margin:0 0 6px">Hi ${esc(opts.firstName)}, here's what needs you in <strong>${esc(opts.workspaceName)}</strong>.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>${more}
<p style="margin:20px 0 0"><a href="${appUrl()}/reminders" style="display:inline-block;background:#17140f;color:#f7f5f0;text-decoration:none;padding:10px 16px;border-radius:9px;font-size:14px">Open reminders</a></p>`,
    footer: `You get this because daily digests are on. <a href="${opts.manageUrl}" style="color:#8a8478">Change or turn off</a>.`,
  });
  const text = [
    `Your reminders for ${formatDay(opts.today)} (${opts.workspaceName})`,
    "",
    ...opts.reminders.slice(0, 25).map((r) => `- ${r.subject}: ${r.title}. ${r.detail}`),
    "",
    `${appUrl()}/reminders`,
  ].join("\n");
  return { html, text };
}

// ---- Invoice to a brand

export function invoiceEmail(opts: {
  sellerName: string;
  number: string;
  total: number;
  dueOn: string | null;
  message: string;
  /** Brand-facing page with UPI and bank details. */
  link?: string | null;
}) {
  const html = layout({
    preheader: `Invoice ${opts.number} from ${opts.sellerName}`,
    body: `${paragraphs(opts.message)}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 4px;border:1px solid #e2ddd1;border-radius:10px;width:100%">
<tr><td style="padding:12px 14px;font-size:13px;color:#6b655a">Invoice</td><td style="padding:12px 14px;text-align:right;font-family:Menlo,Consolas,monospace">${esc(opts.number)}</td></tr>
<tr><td style="padding:0 14px 12px;font-size:13px;color:#6b655a">Amount</td><td style="padding:0 14px 12px;text-align:right;font-family:Menlo,Consolas,monospace;font-weight:bold">${esc(formatINR(opts.total, { paise: true }))}</td></tr>
${opts.dueOn ? `<tr><td style="padding:0 14px 12px;font-size:13px;color:#6b655a">Due</td><td style="padding:0 14px 12px;text-align:right">${esc(formatDay(opts.dueOn))}</td></tr>` : ""}
</table>
${opts.link ? `<p style="margin:18px 0 6px"><a href="${esc(opts.link)}" style="display:inline-block;background:#25170e;color:#fbf3e8;text-decoration:none;font-weight:bold;padding:11px 18px;border-radius:12px">View and pay online</a></p>` : ""}
<p style="font-size:12px;color:#6b655a;margin:10px 0 0">The invoice is attached as a PDF.${opts.link ? " The link above has UPI and bank details, and lets you mark it paid." : ""}</p>`,
    footer: `Sent by ${esc(opts.sellerName)} using ${esc(APP_NAME)}. Reply to this email to reach them directly.`,
  });
  return { html, text: `${opts.message}\n\nInvoice ${opts.number}: ${formatINR(opts.total, { paise: true })}${opts.dueOn ? `, due ${formatDay(opts.dueOn)}` : ""}.\nThe invoice is attached.${opts.link ? `\nView and pay online: ${opts.link}` : ""}` };
}

// ---- Payment nudge to a brand (plain, human)

export function nudgeEmail(opts: { sellerName: string; message: string }) {
  const html = layout({
    preheader: "A note about a pending payment",
    body: paragraphs(opts.message),
    footer: `Sent by ${esc(opts.sellerName)} using ${esc(APP_NAME)}. Reply to this email to reach them directly.`,
  });
  return { html, text: opts.message };
}

// ---- Team invite

export function inviteEmail(opts: { inviter: string; workspaceName: string; role: string; url: string }) {
  const html = layout({
    preheader: `${opts.inviter} invited you to ${opts.workspaceName}`,
    heading: `Join <em>${esc(opts.workspaceName)}</em>`,
    body: `<p style="margin:0 0 14px">${esc(opts.inviter)} invited you to help run ${esc(opts.workspaceName)}'s brand deals, invoices and payments on ${esc(APP_NAME)}, as <strong>${esc(opts.role)}</strong>.</p>
<p style="margin:0"><a href="${opts.url}" style="display:inline-block;background:#17140f;color:#f7f5f0;text-decoration:none;padding:10px 16px;border-radius:9px;font-size:14px">Accept the invite</a></p>
<p style="font-size:12px;color:#6b655a;margin:16px 0 0">The link works for 14 days. Sign in with this email address to accept.</p>`,
  });
  return { html, text: `${opts.inviter} invited you to ${opts.workspaceName} on ${APP_NAME} as ${opts.role}. Accept: ${opts.url}` };
}

// ---- New inquiry from the public media kit

export function inquiryEmail(opts: {
  workspaceName: string;
  name: string;
  company: string;
  email: string;
  budget: string | null;
  message: string;
  url: string;
}) {
  const html = layout({
    preheader: `${opts.company} wants to work with you`,
    heading: `New inquiry from <em>${esc(opts.company)}</em>`,
    body: `<p style="margin:0 0 4px"><strong>${esc(opts.name)}</strong> · <a href="mailto:${esc(opts.email)}" style="color:#17140f">${esc(opts.email)}</a></p>
${opts.budget ? `<p style="margin:0 0 12px;color:#6b655a">Budget: ${esc(opts.budget)}</p>` : ""}
<div style="border-left:3px solid #ff4f8b;padding:4px 0 4px 12px;margin:12px 0">${paragraphs(opts.message)}</div>
<p style="margin:0"><a href="${opts.url}" style="display:inline-block;background:#17140f;color:#f7f5f0;text-decoration:none;padding:10px 16px;border-radius:9px;font-size:14px">Open the deal</a></p>`,
    footer: `It's saved as an inbound deal in ${esc(opts.workspaceName)}.`,
  });
  return {
    html,
    text: `New inquiry from ${opts.company} (${opts.name}, ${opts.email})\n${opts.budget ? `Budget: ${opts.budget}\n` : ""}\n${opts.message}\n\n${opts.url}`,
  };
}
