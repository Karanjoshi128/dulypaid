import { NextResponse, type NextRequest } from "next/server";
import { getAuth } from "@/lib/auth";
import { loadInvoiceDoc } from "@/lib/server/invoices";
import { invoiceFileName, renderInvoicePdf } from "@/lib/server/invoice-pdf";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await getAuth();
  if (!ctx) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const loaded = await loadInvoiceDoc(ctx.workspaceId, id);
  if (!loaded) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const pdf = await renderInvoicePdf(loaded.doc);
  const download = req.nextUrl.searchParams.get("download") === "1";
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${invoiceFileName(loaded.doc)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
