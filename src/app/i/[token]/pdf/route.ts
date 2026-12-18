import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { loadInvoiceDoc } from "@/lib/server/invoices";
import { invoiceFileName, renderInvoicePdf } from "@/lib/server/invoice-pdf";

export const dynamic = "force-dynamic";

/** The PDF behind the brand-facing page. The share token is the credential. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[\w-]{16,40}$/.test(token)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const inv = await prisma.invoice.findUnique({ where: { shareToken: token }, select: { id: true, workspaceId: true, status: true } });
  if (!inv || inv.status === "DRAFT") return NextResponse.json({ error: "Not found" }, { status: 404 });
  const loaded = await loadInvoiceDoc(inv.workspaceId, inv.id);
  if (!loaded) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const pdf = await renderInvoicePdf(loaded.doc);
  const download = req.nextUrl.searchParams.get("download") === "1";
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${invoiceFileName(loaded.doc)}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
