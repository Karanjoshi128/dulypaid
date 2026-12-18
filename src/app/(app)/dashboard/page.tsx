import type { Metadata } from "next";
import { whatsappLink } from "@/lib/whatsapp";
import { nudgeDraft } from "@/lib/nudge";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, CheckCircle2 } from "lucide-react";
import { Section } from "@/components/page-header";
import { BrandMonogram, Money } from "@/components/bits";
import { ColumnChart } from "@/components/column-chart";
import { can, pageCtx } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  addDays,
  currentFY,
  dateToISO,
  diffDays,
  endOfMonth,
  formatDay,
  formatDayShort as fmtDayShort,
  formatMonthShort as fmtMonthShort,
  fyMonths,
  fyRange,
  relativeDay,
  startOfMonth,
  todayISO,
  weekdayShort,
} from "@/lib/dates";
import { formatINR, formatINRCompact } from "@/lib/money";
import { deliverableLabel, STAGE_LABEL, type Stage } from "@/lib/labels";
import { msmeInterest } from "@/lib/msme";
import { SETTLE_TOLERANCE, type PayStatus } from "@/lib/status";
import { deadlinesBetween, TAX_KIND_LABEL } from "@/lib/tax-calendar";
import { dealInclude, listDeals, toDealRow, type DealRow } from "@/lib/server/deals";
import { taxSettingsOf } from "@/lib/server/notifications";
import { cn } from "@/lib/utils";
import { DealBoard, type BoardCard, type BoardColumn } from "./deal-board";
import { ActionButtons, ActionCards, StatStrip, type HeroActions, type Stat } from "./hero";
import { CAL_DOT, MonthCalendar, type CalEvent } from "./month-calendar";
import { ensureShareToken, shareUrl } from "@/lib/server/invoice-share";

export const metadata: Metadata = { title: "Overview" };
export const dynamic = "force-dynamic";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
// en-IN writes September as "Sept"; everywhere else the app uses three letters.
const formatDayShort = (v: string | Date) => fmtDayShort(v).replace("Sept", "Sep");
const formatMonthShort = (v: string) => fmtMonthShort(v).replace("Sept", "Sep");
const NUMBER_WORDS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const DRAFTING = ["NOT_STARTED", "DRAFTING", "CHANGES"];
// How many cards a board column shows before "N more".
const CAP = 6;
const PAID_CAP = 4;

export default async function DashboardPage() {
  const ctx = await pageCtx();
  const ws = ctx.workspace;
  const canWrite = can(ctx.role, "write");
  const today = todayISO();
  const fy = currentFY();
  const range = fyRange(fy);
  const inFy = { gte: day(range.start), lte: day(range.end) };
  const soon = addDays(today, 14);
  const monthStart = startOfMonth(today);
  const monthEnd = endOfMonth(today);
  // Deliverable dates feed both the month calendar and the two-week "Next up" list.
  const datesIn = { gte: day(monthStart), lte: day(monthEnd > soon ? monthEnd : soon) };

  const [deals, boardRaw, attention, invoicesFy, paymentsFy, unpaid, deliverables, creatingWork, filings, counts] = await Promise.all([
    // This FY's deals: the year's numbers and top brands.
    listDeals(ws.id, ws.reminderLeadDays, { fy }),
    // The board: anything still moving, whatever year it was booked in, plus deals paid this FY.
    prisma.deal.findMany({
      where: {
        workspaceId: ws.id,
        stage: { not: "LOST" },
        OR: [
          { stage: { in: ["INBOUND", "NEGOTIATING", "CONFIRMED", "IN_PRODUCTION", "DELIVERED"] } },
          { invoices: { some: { status: { in: ["ISSUED", "SENT"] }, paidAt: null } } },
          { payments: { some: { receivedOn: inFy } } },
        ],
      },
      include: dealInclude,
      orderBy: [{ bookedOn: "desc" }, { createdAt: "desc" }],
    }),
    prisma.notification
      .findMany({
        where: { workspaceId: ws.id, resolvedAt: null, severity: { in: ["CRITICAL", "WARN"] } },
        orderBy: { dueOn: "asc" },
        take: 30,
      })
      // Postgres sorts the enum in declaration order (INFO, WARN, CRITICAL): rank here instead.
      .then((list) => list.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "CRITICAL" ? -1 : 1)).slice(0, 6)),
    prisma.invoice.findMany({ where: { workspaceId: ws.id, status: { in: ["ISSUED", "SENT"] }, issueOn: inFy }, select: { issueOn: true, total: true } }),
    prisma.payment.findMany({
      where: { workspaceId: ws.id, receivedOn: inFy },
      select: { dealId: true, receivedOn: true, amount: true, tdsDeducted: true },
    }),
    // Every unpaid invoice: the money sentence, who is late, the calendar and Next up.
    prisma.invoice.findMany({
      // Undated invoices count too, so Still to come matches /payments.
      where: { workspaceId: ws.id, status: { in: ["ISSUED", "SENT"] }, paidAt: null },
      select: {
        id: true,
        dueOn: true,
        total: true,
        settled: true,
        tdsExpected: true,
        number: true,
        brandId: true,
        dealId: true,
        payments: { select: { tdsDeducted: true } },
        brand: {
          select: {
            name: true,
            contacts: { orderBy: [{ isBilling: "desc" }, { createdAt: "asc" }], take: 1, select: { name: true, phone: true } },
          },
        },
        deal: { select: { title: true } },
      },
      orderBy: { dueOn: "asc" },
    }),
    prisma.deliverable.findMany({
      where: {
        workspaceId: ws.id,
        deal: { stage: { not: "LOST" } },
        OR: [{ draftDueOn: datesIn }, { goLiveOn: datesIn }, { wentLiveOn: datesIn }],
      },
      include: { deal: { select: { id: true, stage: true, brand: { select: { name: true } } } } },
    }),
    // What's next for each deal being made, for its board card.
    prisma.deliverable.findMany({
      where: { workspaceId: ws.id, status: { not: "LIVE" }, deal: { stage: { in: ["CONFIRMED", "IN_PRODUCTION"] } } },
      select: { dealId: true, status: true, draftDueOn: true, goLiveOn: true },
    }),
    prisma.taxFiling.findMany({ where: { workspaceId: ws.id }, select: { kind: true, period: true } }),
    Promise.all([
      prisma.invoice.count({ where: { workspaceId: ws.id, number: { not: null } } }),
      prisma.deal.count({ where: { workspaceId: ws.id } }),
    ]),
  ]);

  // ---- Money owed now (all years), the headline sentence and who is late.
  const open = unpaid
    .filter((i) => i.total - i.settled > SETTLE_TOLERANCE)
    // No due date: sorts last and never counts as late, due this month or coming up.
    .map((i) => ({ ...i, due: dateToISO(i.dueOn) ?? "9999-12-31", outstanding: i.total - i.settled }));
  // What should land in the bank: outstanding minus the TDS the brand still has to deduct
  // (the same rule as /payments, so both screens show the same "lands in your bank" figure).
  const bankAmount = (i: (typeof open)[number]) => {
    const tdsSoFar = i.payments.reduce((s, p) => s + p.tdsDeducted, 0);
    return i.outstanding - Math.max(0, Math.min(i.tdsExpected - tdsSoFar, i.outstanding));
  };
  const expected = open.filter((i) => i.due >= monthStart && i.due <= monthEnd).reduce((s, i) => s + bankAmount(i), 0);
  const late = open.filter((i) => i.due < today);
  const lateBrands = new Set(late.map((i) => i.brandId)).size;
  const toComeNow = open.reduce((s, i) => s + bankAmount(i), 0);
  const lateNow = late.reduce((s, i) => s + bankAmount(i), 0);
  // Per deal, for the board's "₹14K to come" notes.
  const toComeByDeal = new Map<string, number>();
  for (const i of open) if (i.dealId) toComeByDeal.set(i.dealId, (toComeByDeal.get(i.dealId) ?? 0) + bankAmount(i));
  const hasDeals = counts[1] > 0;
  // Credited to the bank this FY (TDS held back is counted separately).
  const received = paymentsFy.reduce((s, p) => s + p.amount, 0);
  const tds = paymentsFy.reduce((s, p) => s + p.tdsDeducted, 0);

  // ---- Tax deadlines not yet marked filed, this month through the next two months.
  const filed = new Set(filings.map((f) => `${f.kind}:${f.period}`));
  const deadlines = deadlinesBetween(monthStart, addDays(today, 60), taxSettingsOf(ws)).filter((d) => !filed.has(`${d.kind}:${d.period}`));

  // ---- The board.
  const board = boardRaw.map((d) => toDealRow(d, today, ws.reminderLeadDays));
  const lastPaid = new Map<string, string>();
  for (const p of paymentsFy) {
    const on = dateToISO(p.receivedOn);
    if ((lastPaid.get(p.dealId) ?? "") < on) lastPaid.set(p.dealId, on);
  }
  const nextWork = new Map<string, { on: string; note: string }>();
  for (const v of creatingWork) {
    const draft = dateToISO(v.draftDueOn);
    const golive = dateToISO(v.goLiveOn);
    const options = [
      ...(draft && draft >= today && DRAFTING.includes(v.status) ? [{ on: draft, note: `Draft due ${formatDayShort(draft)}` }] : []),
      ...(golive && golive >= today ? [{ on: golive, note: `Live ${formatDayShort(golive)}` }] : []),
    ];
    for (const o of options) if (!nextWork.has(v.dealId) || o.on < nextWork.get(v.dealId)!.on) nextWork.set(v.dealId, o);
  }

  const amountOf = (d: DealRow) => (d.isBarter ? "Barter" : formatINR(d.amount));
  const card = (d: DealRow, note: string, tone: BoardCard["tone"]): BoardCard => ({
    id: d.id,
    brand: d.brand.name,
    title: d.title,
    amount: amountOf(d),
    note,
    tone,
  });

  // Each deal sits in one column, placed by where its money really is. Once a deal has an
  // issued invoice its payment status decides (unpaid or part paid: "Live, not paid";
  // fully paid: "Paid"), whatever its stage says, because the stage is not moved forward
  // when an invoice is issued or a payment lands. Before any invoice, the stage decides.
  type Lane = "talking" | "creating" | "live" | "paid" | null;
  const laneOf = (d: DealRow): Lane => {
    if (d.payStatus === "PAID") return "paid";
    if (d.payStatus !== "NOT_INVOICED") return "live";
    if (d.stage === "INBOUND" || d.stage === "NEGOTIATING") return "talking";
    if (d.stage === "CONFIRMED" || d.stage === "IN_PRODUCTION") return "creating";
    // Delivered and not invoiced: the next step is the invoice. Nothing to collect on a
    // barter, or on a closed deal that was never invoiced.
    if (d.stage === "DELIVERED" && !d.isBarter) return "live";
    return null;
  };
  const lane = new Map(board.map((d) => [d.id, laneOf(d)]));
  const talking = board.filter((d) => lane.get(d.id) === "talking");
  const creating = board.filter((d) => lane.get(d.id) === "creating");
  const RANK: Partial<Record<PayStatus, number>> = { OVERDUE: 0, DUE_SOON: 1, PARTIAL: 2, NOT_INVOICED: 3, AWAITING: 4 };
  const liveUnpaid = board
    .filter((d) => lane.get(d.id) === "live")
    .sort(
      (a, b) =>
        (RANK[a.payStatus] ?? 9) - (RANK[b.payStatus] ?? 9) ||
        b.daysLate - a.daysLate ||
        (a.dueOn ?? a.goLiveOn ?? a.bookedOn).localeCompare(b.dueOn ?? b.goLiveOn ?? b.bookedOn),
    );
  // Paid this financial year (a deal settled in an earlier year has left the board).
  const paid = board
    .filter((d) => lane.get(d.id) === "paid" && lastPaid.has(d.id))
    .sort((a, b) => lastPaid.get(b.id)!.localeCompare(lastPaid.get(a.id)!));

  const liveCard = (d: DealRow, i: number): BoardCard => {
    const due = d.dueOn ? formatDayShort(d.dueOn) : null;
    switch (d.payStatus) {
      case "OVERDUE":
        // Only the most-late deal pops; more than one hard shadow and nothing stands out.
        return { ...card(d, `${d.daysLate} day${d.daysLate === 1 ? "" : "s"} late`, "late"), pop: i === 0 };
      case "DUE_SOON":
        return card(d, due ? `Due ${due}` : "Due soon", "due");
      case "PARTIAL":
        // What still lands in the bank, the same basis as the Still to come figure.
        return card(d, `${formatINRCompact(toComeByDeal.get(d.id) ?? d.outstanding)} to come${due ? `, due ${due}` : ""}`, "due");
      case "NOT_INVOICED":
        return card(d, "Send invoice", "todo");
      default:
        return card(d, due ? `Due ${due}` : "Awaiting payment", "plain");
    }
  };

  const columns: BoardColumn[] = [
    {
      key: "talking",
      title: "Talking",
      cards: talking.slice(0, CAP).map((d) => card(d, STAGE_LABEL[d.stage as Stage], "plain")),
      total: talking.length,
      empty: "No conversations open",
      moreHref: "/deals?view=board",
    },
    {
      key: "creating",
      title: "Creating",
      cards: creating.slice(0, CAP).map((d) => card(d, nextWork.get(d.id)?.note ?? STAGE_LABEL[d.stage as Stage], "plain")),
      total: creating.length,
      empty: "Nothing in production",
      moreHref: "/deals?view=board",
    },
    {
      key: "live",
      title: "Live, not paid",
      tinted: true,
      cards: liveUnpaid.slice(0, CAP).map(liveCard),
      total: liveUnpaid.length,
      // Never "nobody owes you" while money is still to come (e.g. on an invoice with no deal).
      empty: toComeNow > 0 ? `${formatINRCompact(toComeNow)} still to come on invoices` : "Nobody owes you. Nice.",
      moreHref: "/payments",
    },
    {
      key: "paid",
      title: "Paid",
      cards: paid.slice(0, PAID_CAP).map((d) => card(d, "Paid", "paid")),
      total: paid.length,
      // Part payments count as Received but leave the deal in "Live, not paid".
      empty: received > 0 ? "No deal fully paid yet" : "No payments yet this year",
      moreHref: "/payments",
    },
  ];

  // ---- Up to three actions.
  const worst = late[0];
  const uninvoiced = board
    .filter((d) => d.stage === "DELIVERED" && d.payStatus === "NOT_INVOICED" && !d.isBarter)
    .sort((a, b) => (a.goLiveOn ?? a.bookedOn).localeCompare(b.goLiveOn ?? b.bookedOn))[0];
  const nextTax = deadlines.find((d) => d.dueOn >= today && d.dueOn <= addDays(today, 30));
  const interest =
    worst && ws.msmeRegistered && ws.udyamNumber ? msmeInterest(worst.outstanding, worst.due, today, ws.msmeBankRateBps) : 0;
  const gstNote = (d: DealRow) =>
    d.breakdown.igst > 0 ? " with IGST" : d.breakdown.gst > 0 ? " with GST" : "";
  const worstLink = canWrite && worst?.number ? shareUrl(await ensureShareToken(worst.id)) : null;
  const actions: HeroActions = {
    canWrite,
    late: worst
      ? {
          brand: worst.brand.name,
          // Writers get the invoice page's payment reminder, opened in WhatsApp.
          href: `/invoices/${worst.id}`,
          whatsapp:
            canWrite && worst.number
              ? whatsappLink(
                  nudgeDraft({
                    contactName: worst.brand.contacts[0]?.name ?? null,
                    senderName: ctx.user.name || ws.name,
                    number: worst.number,
                    campaign: worst.deal?.title ?? null,
                    outstanding: worst.outstanding,
                    dueOn: worst.due,
                    today,
                    msme: { enabled: ws.msmeRegistered, udyam: ws.udyamNumber, bankRateBps: ws.msmeBankRateBps },
                    link: worstLink,
                  }).body,
                  worst.brand.contacts[0]?.phone,
                )
              : null,
          amount: formatINR(worst.outstanding),
          daysLate: diffDays(today, worst.due),
          detail: [worst.deal?.title, `due ${formatDayShort(worst.due)}`, interest >= 100 ? `interest ${formatINR(Math.round(interest / 100) * 100)}` : null]
            .filter(Boolean)
            .join(" · "),
        }
      : null,
    invoice:
      canWrite && uninvoiced
        ? {
            brand: uninvoiced.brand.name,
            href: `/invoices/new?deal=${uninvoiced.id}`,
            detail: [
              uninvoiced.goLiveOn ? `Live ${formatDayShort(uninvoiced.goLiveOn)}` : uninvoiced.title,
              `${formatINR(uninvoiced.breakdown.invoiceTotal)}${gstNote(uninvoiced)}`,
            ].join(" · "),
          }
        : null,
    tax: nextTax
      ? {
          short: `${TAX_KIND_LABEL[nextTax.kind]} ${relativeDay(nextTax.dueOn, today)}`,
          title: nextTax.title,
          detail: `Due ${weekdayShort(nextTax.dueOn)}, ${formatDayShort(nextTax.dueOn)} · ${relativeDay(nextTax.dueOn, today)}`,
        }
      : null,
    newDeal: canWrite && !hasDeals,
  };

  // ---- Month calendar.
  const events: CalEvent[] = [
    ...open
      .filter((i) => i.due >= monthStart && i.due <= monthEnd)
      .map((i) => ({
        day: i.due,
        kind: i.due < today ? ("late" as const) : ("pay" as const),
        label: `${i.brand.name} payment ${i.due < today ? "late" : "due"}, ${formatINR(i.outstanding)}`,
        href: `/invoices/${i.id}`,
      })),
    ...deliverables.flatMap((v) => {
      const out: CalEvent[] = [];
      const label = deliverableLabel(v);
      const draft = dateToISO(v.draftDueOn);
      if (draft && draft >= monthStart && draft <= monthEnd && DRAFTING.includes(v.status)) {
        out.push({ day: draft, kind: "content", label: `${v.deal.brand.name} ${label} draft due`, href: `/deals/${v.dealId}` });
      }
      const live = dateToISO(v.wentLiveOn ?? v.goLiveOn);
      if (live && live >= monthStart && live <= monthEnd) {
        out.push({
          day: live,
          kind: "content",
          label: `${v.deal.brand.name} ${label} ${v.status === "LIVE" ? "went" : "goes"} live`,
          href: `/deals/${v.dealId}`,
        });
      }
      return out;
    }),
    ...deadlines
      .filter((d) => d.dueOn <= monthEnd)
      .map((d) => ({
        day: d.dueOn,
        kind: d.dueOn < today ? ("late" as const) : ("tax" as const),
        label: `${d.title}${d.dueOn < today ? ", not marked filed" : ""}`,
        href: "/tax",
      })),
  ];

  // ---- Next up: the coming fortnight.
  type Up = { day: string; title: string; sub: string; href: string; tone: string };
  const upcoming: Up[] = [
    ...deliverables
      .filter((v) => v.status !== "LIVE" && v.deal.stage !== "INBOUND" && v.deal.stage !== "NEGOTIATING")
      .flatMap((v) => {
        const out: Up[] = [];
        const draft = dateToISO(v.draftDueOn);
        if (draft && draft >= today && draft <= soon && DRAFTING.includes(v.status)) {
          out.push({ day: draft, title: v.deal.brand.name, sub: `${deliverableLabel(v)} draft due`, href: `/deals/${v.dealId}`, tone: CAL_DOT.content });
        }
        const golive = dateToISO(v.goLiveOn);
        if (golive && golive >= today && golive <= soon) {
          out.push({ day: golive, title: v.deal.brand.name, sub: `${deliverableLabel(v)} goes live`, href: `/deals/${v.dealId}`, tone: CAL_DOT.content });
        }
        return out;
      }),
    ...open
      .filter((i) => i.due >= today && i.due <= soon)
      .map((i) => ({ day: i.due, title: i.brand.name, sub: `${formatINR(i.outstanding)} payment due`, href: `/invoices/${i.id}`, tone: CAL_DOT.pay })),
    ...deadlines
      .filter((d) => d.dueOn >= today && d.dueOn <= soon)
      .map((d) => ({ day: d.dueOn, title: d.title, sub: "Tax deadline", href: "/tax", tone: CAL_DOT.tax })),
  ].sort((a, b) => a.day.localeCompare(b.day));

  // ---- The year's numbers.
  const live = deals.filter((d) => d.stage !== "LOST");
  const booked = live.filter((d) => !["INBOUND", "NEGOTIATING"].includes(d.stage));
  // One basis for the whole strip: what lands in your bank (invoice total incl. GST, less TDS),
  // the same figure /payments uses. Deal value lives on the Top brands list and in Reports.
  const bookedBank = booked.filter((d) => !d.isBarter).reduce((s, d) => s + d.breakdown.bankCredit, 0);
  const stats: Stat[] = [
    { k: "Booked this FY", v: formatINRCompact(bookedBank), sub: `${booked.length} deal${booked.length === 1 ? "" : "s"}`, href: "/deals" },
    { k: "Received", v: formatINRCompact(received), sub: tds > 0 ? `plus ${formatINRCompact(tds)} TDS to claim` : "this FY", href: "/payments", tone: "text-paid-ink" },
    {
      k: "Still to come",
      v: formatINRCompact(toComeNow),
      sub: `${open.length} unpaid invoice${open.length === 1 ? "" : "s"}`,
      href: "/payments",
    },
    {
      k: "Late",
      v: formatINRCompact(lateNow),
      sub: lateBrands ? `${lateBrands} brand${lateBrands === 1 ? "" : "s"} late` : "nothing late",
      href: lateBrands ? "/payments?status=OVERDUE" : "/payments",
      tone: lateBrands ? "text-late-ink" : undefined,
    },
  ];
  const statsBasis = "Lands in your bank: invoice total incl. GST, less TDS";

  const months = fyMonths(fy);
  const chart = months.map((m) => ({
    key: m,
    label: formatMonthShort(m),
    title: formatMonthShort(m) + ` ${m.slice(0, 4)}`,
    value: paymentsFy.filter((p) => dateToISO(p.receivedOn).startsWith(m)).reduce((s, p) => s + p.amount, 0),
    ghost: invoicesFy.filter((i) => dateToISO(i.issueOn).startsWith(m)).reduce((s, i) => s + i.total, 0),
  }));

  const brandTotals = Object.values(
    booked.reduce<Record<string, { id: string; name: string; value: number }>>((acc, d) => {
      acc[d.brand.id] = acc[d.brand.id] ?? { id: d.brand.id, name: d.brand.name, value: 0 };
      acc[d.brand.id].value += d.amount;
      return acc;
    }, {}),
  )
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);
  const topValue = Math.max(1, ...brandTotals.map((b) => b.value));

  const setup = [
    { done: Boolean(ws.legalName && ws.addressLine1 && ws.stateCode), label: "Add your business details", href: "/settings/business" },
    { done: Boolean(ws.bankAccountNumber || ws.upiId), label: "Add bank or UPI details for invoices", href: "/settings/invoicing" },
    { done: hasDeals, label: "Add your first deal", href: "/deals/new" },
    { done: counts[0] > 0, label: "Issue your first invoice", href: "/invoices/new" },
  ];
  const setupDone = setup.filter((s) => s.done).length;

  const lateLine =
    lateBrands === 0 ? null : lateBrands === 1 ? "One brand is late." : `${NUMBER_WORDS[lateBrands] ?? lateBrands} brands are late.`;
  const rupees = Math.round(expected / 100) * 100;

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_19.5rem] lg:grid-cols-[minmax(0,1fr)_20.5rem] xl:grid-cols-[minmax(0,1fr)_23.75rem]">
        <div className="min-w-0 space-y-5">
          <div>
            <p className="text-muted-foreground text-sm font-semibold">
              {weekdayShort(today)}, {formatDay(today).replace("Sept", "Sep")}
            </p>
            <h1 className="headline mt-1.5 text-[1.875rem] leading-[1.08] sm:text-[2.5rem] lg:text-[2.875rem] xl:text-[3.25rem]">
              {rupees > 0 ? (
                <>
                  <span className="whitespace-nowrap">{formatINR(rupees)}</span> is on its way this month.
                </>
              ) : (
                <>Nothing is due this month.</>
              )}{" "}
              <em className={cn("block", lateLine && "late")}>
                {lateLine ?? (hasDeals ? "Nothing is late." : "Let’s add your first deal.")}
              </em>
            </h1>
          </div>
          <ActionButtons a={actions} className="hidden lg:flex" />
          <ActionCards a={actions} className="lg:hidden" />
          {/* Phones and tablets get the numbers right under the hero, before the board. */}
          {hasDeals && <StatStrip stats={stats} caption={statsBasis} variant="grid" className="lg:hidden" />}
          {hasDeals && <StatStrip stats={stats} caption={statsBasis} variant="inline" className="hidden lg:block" />}
        </div>
        <MonthCalendar today={today} events={events} className="hidden md:block" />
      </div>

      {setupDone < setup.length && (
        <section aria-labelledby="setup-title" className="bg-card rounded-[22px] border-[1.5px] p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-md space-y-2">
              <div className="label-caps">
                Setup · {setupDone} of {setup.length}
              </div>
              <h2 id="setup-title" className="headline text-2xl">
                Four steps to clean <em>books.</em>
              </h2>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Your details go on every invoice. After that, each deal works out its own TDS, GST and due date.
              </p>
            </div>
            <ol className="w-full max-w-md space-y-2">
              {setup.map((s, i) => (
                <li key={s.label}>
                  <Link
                    href={s.href}
                    className={cn(
                      "group flex items-center gap-3 rounded-[14px] border-[1.5px] px-3.5 py-3 text-sm font-semibold transition-colors",
                      s.done ? "bg-muted/50 text-muted-foreground" : "bg-background hover:border-foreground/40",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-6 shrink-0 place-items-center rounded-full text-[0.6875rem] font-bold",
                        s.done ? "bg-paid text-background" : "bg-brand text-brand-foreground",
                      )}
                    >
                      {s.done ? <Check className="size-3.5" aria-label="Done" /> : i + 1}
                    </span>
                    <span className={cn("flex-1", s.done && "line-through")}>{s.label}</span>
                    {!s.done && <ArrowRight className="text-muted-foreground size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />}
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {board.length > 0 && <DealBoard columns={columns} />}

      <div className="grid gap-4 lg:grid-cols-5">
        <Section
          className="lg:col-span-3"
          title="Needs your attention"
          action={
            <Link href="/reminders" className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs font-bold">
              All reminders <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          }
          bodyClassName="p-0 sm:p-0"
        >
          {attention.length === 0 ? (
            <div className="bg-paid/10 mx-5 mb-5 flex items-center gap-3 rounded-[16px] px-3.5 py-3 text-sm sm:mx-6 sm:mb-6">
              <CheckCircle2 className="text-paid-ink size-5 shrink-0" aria-hidden />
              <span>
                <span className="font-bold">All clear.</span> <span className="text-muted-foreground">Nothing urgent is waiting on you.</span>
              </span>
            </div>
          ) : (
            <ul className="divide-y-[1.5px] border-t-[1.5px]">
              {attention.map((n) => (
                <li key={n.id}>
                  <Link href={n.href ?? "/reminders"} className="hover:bg-muted/60 flex items-start gap-3 px-5 py-3.5 transition-colors sm:px-6">
                    <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.severity === "CRITICAL" ? "bg-late" : "bg-due")} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm">
                        <span className="font-bold">{n.subject}</span>{" "}
                        <span className={cn("font-semibold", n.severity === "CRITICAL" ? "text-late-ink" : "text-due-ink")}>· {n.title}</span>
                      </span>
                      <span className="text-muted-foreground mt-0.5 block truncate text-xs">{n.detail}</span>
                    </span>
                    {n.dueOn && <span className="figure text-muted-foreground shrink-0 text-xs">{formatDayShort(n.dueOn)}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section className="lg:col-span-2" title="Next up" description="The coming two weeks." bodyClassName="p-0 sm:p-0">
          {upcoming.length === 0 ? (
            <p className="text-muted-foreground px-5 pb-6 text-sm sm:px-6">Nothing scheduled in the next two weeks.</p>
          ) : (
            <ol className="divide-y-[1.5px] border-t-[1.5px]">
              {upcoming.slice(0, 7).map((u, i) => {
                const n = diffDays(u.day, today);
                return (
                  <li key={i}>
                    <Link href={u.href} className="hover:bg-muted/60 flex items-center gap-3 px-5 py-3 transition-colors sm:px-6">
                      <span className="bg-muted grid w-11 shrink-0 place-items-center rounded-[12px] py-1.5 leading-none">
                        <span className="font-display text-[1.0625rem] font-semibold">{Number(u.day.slice(8))}</span>
                        <span className="text-muted-foreground mt-0.5 text-[0.625rem] font-bold uppercase">{formatMonthShort(u.day)}</span>
                      </span>
                      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", u.tone)} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">{u.title}</span>
                        <span className="text-muted-foreground block truncate text-xs">{u.sub}</span>
                      </span>
                      <span className="text-muted-foreground shrink-0 text-xs font-semibold">{n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n}d`}</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}
        </Section>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Section
          className="lg:col-span-3"
          title="Money in, month by month"
          description={`FY ${fy}: what reached your bank against invoice totals (incl. GST). Tap or point at a month for figures.`}
        >
          <ColumnChart
            columns={chart}
            valueLabel="Received"
            ghostLabel="Invoiced"
            ariaLabel={`Received and invoiced by month, FY ${fy}`}
            emptyNote="No invoices or payments yet this year. Months fill in as money comes in."
            thinLabels
          />
        </Section>
        <Section
          className="lg:col-span-2"
          title="Top brands this year"
          description={`Deal value booked in FY ${fy}, before agency fee and GST.`}
          action={
            <Link href="/brands" className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs font-bold">
              All brands <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          }
        >
          {brandTotals.length === 0 ? (
            <p className="text-muted-foreground text-sm">No booked deals yet.</p>
          ) : (
            <ul className="space-y-3.5">
              {brandTotals.map((b) => (
                <li key={b.id}>
                  <Link href={`/brands/${b.id}`} className="group flex items-center gap-3">
                    <BrandMonogram name={b.name} className="size-8 rounded-[10px] text-[0.625rem]" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate font-bold group-hover:underline">{b.name}</span>
                        <Money paise={b.value} className="text-muted-foreground shrink-0 text-xs" />
                      </span>
                      <span className="bg-muted mt-1.5 block h-1.5 overflow-hidden rounded-full">
                        <span className="bg-brand block h-full rounded-full" style={{ width: `${(b.value / topValue) * 100}%` }} />
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
}
