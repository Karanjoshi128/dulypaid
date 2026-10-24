import { NextResponse, type NextRequest } from "next/server";
import { getAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { currentFY, dateToISO, formatDay, fyRange, isValidFY } from "@/lib/dates";
import { rupees, toCsv, type Cell } from "@/lib/csv";
import { stateName } from "@/lib/gst";
import { STAGE_LABEL, EXPENSE_CATEGORY_LABEL, NETWORK_LABEL, EARNING_STATUS_LABEL, PAYMENT_MODE_LABEL, TDS_STATUS_LABEL, type Stage } from "@/lib/labels";
import { computeBreakdown } from "@/lib/finance";

export const dynamic = "force-dynamic";

const KINDS = ["deals", "invoices", "gstr1", "payments", "expenses", "affiliate"] as const;
type Kind = (typeof KINDS)[number];

const pos = (code: string | null) => (code ? `${code}-${code === "96" ? "Other Country" : stateName(code) ?? ""}` : "");

export async function GET(req: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const { kind: raw } = await params;
  const { ctx } = await getAuth();
  if (!ctx) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  if (!KINDS.includes(raw as Kind)) return NextResponse.json({ error: "Unknown export" }, { status: 404 });
  const kind = raw as Kind;
  const fyParam = req.nextUrl.searchParams.get("fy");
  const fy = fyParam && isValidFY(fyParam) ? fyParam : currentFY();
  const { start, end } = fyRange(fy);
  const inFy = { gte: new Date(`${start}T00:00:00Z`), lte: new Date(`${end}T00:00:00Z`) };
  const ws = ctx.workspace;
  let header: string[] = [];
  let rows: Cell[][] = [];

  if (kind === "deals") {
    const deals = await prisma.deal.findMany({
      where: { workspaceId: ws.id, bookedOn: inFy },
      include: { brand: { select: { name: true } }, payments: true, invoices: { where: { status: { in: ["ISSUED", "SENT"] } } } },
      orderBy: { bookedOn: "asc" },
    });
    header = ["Booked on", "Brand", "Campaign", "Stage", "Locked value", "Agency fee", "Taxable", "TDS expected", "GST", "Invoice total", "Net receivable", "Invoiced", "Received", "TDS deducted", "Outstanding", "Barter"];
    rows = deals.map((d) => {
      const b = computeBreakdown({ amount: d.amount, agencyFeeBps: d.agencyFeeBps, agencyFeeMode: d.agencyFeeMode, tdsBps: d.tdsBps, gstBps: d.gstBps, supplyType: d.supplyType });
      const invoiced = d.invoices.reduce((s, i) => s + i.total, 0);
      const settled = d.invoices.reduce((s, i) => s + i.settled, 0);
      return [
        dateToISO(d.bookedOn), d.brand.name, d.title, STAGE_LABEL[d.stage as Stage], rupees(d.amount), rupees(b.agencyFee), rupees(b.taxable),
        rupees(b.tds), rupees(b.gst), rupees(b.invoiceTotal), rupees(b.netReceivable), rupees(invoiced),
        rupees(d.payments.reduce((s, p) => s + p.amount, 0)), rupees(d.payments.reduce((s, p) => s + p.tdsDeducted, 0)),
        rupees(Math.max(0, invoiced - settled)), d.isBarter ? "Yes" : "No",
      ];
    });
  }

  if (kind === "invoices" || kind === "gstr1") {
    const invoices = await prisma.invoice.findMany({
      where: { workspaceId: ws.id, issueOn: inFy, status: kind === "gstr1" ? { in: ["ISSUED", "SENT"] } : { not: "DRAFT" } },
      include: { brand: true },
      orderBy: [{ issueOn: "asc" }, { seq: "asc" }],
    });
    if (kind === "invoices") {
      header = ["Invoice no.", "Date", "Due", "Status", "Customer", "Customer GSTIN", "Place of supply", "Taxable", "CGST", "SGST", "IGST", "Total", "TDS expected", "Settled", "Outstanding", "Paid on"];
      rows = invoices.map((i) => [
        i.number, dateToISO(i.issueOn), dateToISO(i.dueOn), i.status, i.brand.legalName || i.brand.name, i.brand.gstin, pos(i.placeOfSupply),
        rupees(i.taxable), rupees(i.cgst), rupees(i.sgst), rupees(i.igst), rupees(i.total), rupees(i.tdsExpected), rupees(i.settled),
        rupees(i.status === "CANCELLED" ? 0 : Math.max(0, i.total - i.settled)), i.paidAt ? i.paidAt.toISOString().slice(0, 10) : "",
      ]);
    } else {
      // One sheet, sectioned the way the GST offline tool groups outward supplies.
      header = ["Section", "GSTIN/UIN of Recipient", "Receiver Name", "Invoice Number", "Invoice date", "Invoice Value", "Place Of Supply", "Reverse Charge", "Invoice Type", "Rate", "Taxable Value", "Integrated Tax", "Central Tax", "State/UT Tax", "Cess Amount"];
      rows = invoices.map((i) => {
        const section = i.supplyType === "EXPORT" ? "EXPWOP" : i.brand.gstin ? "B2B" : "B2CS";
        return [
          section, i.brand.gstin ?? "", i.brand.legalName || i.brand.name, i.number, formatDay(i.issueOn).replace(/ /g, "-"),
          rupees(i.total), pos(i.placeOfSupply), "N", section === "B2B" ? "Regular B2B" : section === "EXPWOP" ? "WOPAY" : "",
          (i.gstBps / 100).toFixed(2), rupees(i.taxable), rupees(i.igst), rupees(i.cgst), rupees(i.sgst), "0.00",
        ];
      });
    }
  }

  if (kind === "payments") {
    const payments = await prisma.payment.findMany({
      where: { workspaceId: ws.id, receivedOn: inFy },
      include: { deal: { select: { title: true, brand: { select: { name: true, pan: true, gstin: true } } } }, invoice: { select: { number: true } } },
      orderBy: { receivedOn: "asc" },
    });
    header = ["Received on", "Brand", "Brand PAN", "Campaign", "Invoice", "Credited to bank", "TDS deducted", "Gross settled", "Mode", "Reference", "TDS status", "Form 16A received"];
    rows = payments.map((p) => [
      dateToISO(p.receivedOn), p.deal.brand.name, p.deal.brand.pan ?? (p.deal.brand.gstin ? p.deal.brand.gstin.slice(2, 12) : ""), p.deal.title,
      p.invoice?.number ?? "Advance", rupees(p.amount), rupees(p.tdsDeducted), rupees(p.amount + p.tdsDeducted), PAYMENT_MODE_LABEL[p.mode],
      p.reference, TDS_STATUS_LABEL[p.tdsStatus], p.tdsCertificate ? "Yes" : "No",
    ]);
  }

  if (kind === "expenses") {
    const expenses = await prisma.expense.findMany({
      where: { workspaceId: ws.id, spentOn: inFy },
      include: { deal: { select: { title: true } } },
      orderBy: { spentOn: "asc" },
    });
    header = ["Date", "Vendor", "Category", "Description", "Amount (incl. GST)", "GST paid", "Amount excl. GST", "Campaign"];
    rows = expenses.map((e) => [
      dateToISO(e.spentOn), e.vendor, EXPENSE_CATEGORY_LABEL[e.category], e.description, rupees(e.amount), rupees(e.gstAmount),
      rupees(e.amount - e.gstAmount), e.deal?.title,
    ]);
  }

  if (kind === "affiliate") {
    const earnings = await prisma.affiliateEarning.findMany({
      where: { workspaceId: ws.id, month: inFy },
      include: { program: { select: { name: true, network: true } } },
      orderBy: { month: "asc" },
    });
    header = ["Month", "Program", "Network", "Orders", "Clicks", "Commission", "Status", "Paid on"];
    rows = earnings.map((e) => [
      dateToISO(e.month).slice(0, 7), e.program.name, NETWORK_LABEL[e.program.network], e.orders, e.clicks, rupees(e.amount),
      EARNING_STATUS_LABEL[e.status], dateToISO(e.paidOn),
    ]);
  }

  const name = `${ws.handle}-${kind}-FY${fy}.csv`;
  return new NextResponse(toCsv(header, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
