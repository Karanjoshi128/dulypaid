import "server-only";
import path from "node:path";
import { Document, Font, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { amountInWords, formatINR, formatPercent } from "@/lib/money";
import { formatDay } from "@/lib/dates";
import {
  addressLines,
  docTitle,
  LUT_DECLARATION,
  placeOfSupplyLabel,
  type InvoiceDoc,
} from "@/lib/invoice-doc";
import { APP_NAME } from "@/lib/brand";

const FONT_DIR = path.join(process.cwd(), "src", "assets", "fonts");
let registered = false;

function registerFonts() {
  if (registered) return;
  Font.register({
    family: "Noto Sans",
    fonts: [
      { src: path.join(FONT_DIR, "NotoSans-Regular.ttf"), fontWeight: 400 },
      { src: path.join(FONT_DIR, "NotoSans-SemiBold.ttf"), fontWeight: 600 },
      { src: path.join(FONT_DIR, "NotoSans-Bold.ttf"), fontWeight: 700 },
    ],
  });
  Font.register({
    family: "Noto Sans Mono",
    fonts: [
      { src: path.join(FONT_DIR, "NotoSansMono-Regular.ttf"), fontWeight: 400 },
      { src: path.join(FONT_DIR, "NotoSansMono-Medium.ttf"), fontWeight: 500 },
    ],
  });
  // Don't hyphenate names, GSTINs or addresses.
  Font.registerHyphenationCallback((word) => [word]);
  registered = true;
}

const INK = "#17140F";
const MUTED = "#6B655A";
const RULE = "#E2DDD1";
const BRAND = "#D9472B";
const PAPER = "#FBFAF6";

const s = StyleSheet.create({
  page: { fontFamily: "Noto Sans", fontSize: 9, color: INK, paddingTop: 40, paddingBottom: 56, paddingLeft: 58, paddingRight: 40, backgroundColor: "#FFFFFF" },
  margin: { position: "absolute", top: 0, bottom: 0, left: 34, width: 4, borderLeftWidth: 0.75, borderRightWidth: 0.75, borderColor: BRAND, opacity: 0.55 },
  row: { flexDirection: "row" },
  between: { flexDirection: "row", justifyContent: "space-between" },
  label: { fontFamily: "Noto Sans Mono", fontSize: 6.5, letterSpacing: 0.8, color: MUTED, textTransform: "uppercase", marginBottom: 3 },
  mono: { fontFamily: "Noto Sans Mono" },
  h1: { fontSize: 18, fontWeight: 600, letterSpacing: -0.3 },
  title: { fontSize: 15, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase", textAlign: "right" },
  muted: { color: MUTED },
  box: { borderWidth: 0.75, borderColor: RULE, borderRadius: 6, padding: 10 },
  th: { fontFamily: "Noto Sans Mono", fontSize: 6.5, letterSpacing: 0.8, color: MUTED, textTransform: "uppercase", paddingVertical: 6 },
  td: { paddingVertical: 7 },
  right: { textAlign: "right" },
  stamp: {
    alignSelf: "center",
    borderWidth: 2,
    borderColor: "#1B9A5C",
    color: "#1B9A5C",
    borderRadius: 6,
    paddingVertical: 3,
    paddingHorizontal: 10,
    fontFamily: "Noto Sans Mono",
    fontWeight: 500,
    fontSize: 16,
    letterSpacing: 3,
    transform: "rotate(-8deg)",
    opacity: 0.85,
  },
});

function KeyVal({ k, v }: { k: string; v: string }) {
  return (
    <View style={[s.between, { marginBottom: 2 }]}>
      <Text style={s.muted}>{k}</Text>
      <Text style={s.mono}>{v}</Text>
    </View>
  );
}

export function InvoicePdf({ doc }: { doc: InvoiceDoc }) {
  const seller = doc.seller;
  const buyer = doc.buyer;
  const sellerName = seller.legalName || seller.name;
  const intra = doc.supplyType === "INTRA";
  const gst = doc.supplyType === "INTRA" || doc.supplyType === "INTER";
  const half = formatPercent(doc.gstBps / 2);
  return (
    <Document title={`${doc.number ?? "Draft invoice"} · ${sellerName}`} author={sellerName} creator={APP_NAME} producer={APP_NAME}>
      <Page size="A4" style={s.page}>
        <View style={s.margin} fixed />

        {/* Header */}
        <View style={[s.between, { alignItems: "flex-start" }]}>
          <View style={{ maxWidth: 270 }}>
            <Text style={s.h1}>{sellerName}</Text>
            {seller.legalName && seller.legalName !== seller.name && <Text style={[s.muted, { marginTop: 1 }]}>{seller.name}</Text>}
            <View style={{ marginTop: 6 }}>
              {addressLines(seller).map((l, i) => (
                <Text key={i} style={s.muted}>
                  {l}
                </Text>
              ))}
            </View>
            <View style={{ marginTop: 6 }}>
              {seller.gstin && <Text>GSTIN: <Text style={s.mono}>{seller.gstin}</Text></Text>}
              {seller.pan && <Text>PAN: <Text style={s.mono}>{seller.pan}</Text></Text>}
              {seller.udyamNumber && <Text>Udyam: <Text style={s.mono}>{seller.udyamNumber}</Text></Text>}
              {seller.email && <Text style={s.muted}>{seller.email}</Text>}
              {seller.phone && <Text style={s.muted}>{seller.phone}</Text>}
            </View>
          </View>
          <View style={{ width: 200 }}>
            <Text style={s.title}>{docTitle(doc.kind)}</Text>
            {doc.kind === "BILL" && <Text style={[s.muted, s.right, { fontSize: 7.5 }]}>Supplier not registered under GST</Text>}
            <View style={{ marginTop: 10 }}>
              <KeyVal k="Invoice no." v={doc.number ?? "DRAFT"} />
              <KeyVal k="Date" v={formatDay(doc.issueOn)} />
              {doc.dueOn && <KeyVal k="Due" v={formatDay(doc.dueOn)} />}
              {gst || doc.kind === "EXPORT" ? <KeyVal k="Place of supply" v={placeOfSupplyLabel(doc.placeOfSupply)} /> : null}
            </View>
          </View>
        </View>

        {/* Bill to */}
        <View style={[s.box, { marginTop: 22, flexDirection: "row", justifyContent: "space-between" }]}>
          <View style={{ maxWidth: 300 }}>
            <Text style={s.label}>Bill to</Text>
            <Text style={{ fontWeight: 600, fontSize: 10 }}>{buyer.legalName || buyer.name}</Text>
            {buyer.legalName && buyer.legalName !== buyer.name && <Text style={s.muted}>{buyer.name}</Text>}
            {addressLines(buyer).map((l, i) => (
              <Text key={i} style={s.muted}>
                {l}
              </Text>
            ))}
            {buyer.gstin && (
              <Text style={{ marginTop: 3 }}>
                GSTIN: <Text style={s.mono}>{buyer.gstin}</Text>
              </Text>
            )}
          </View>
          {doc.campaign && (
            <View style={{ maxWidth: 160 }}>
              <Text style={[s.label, s.right]}>Campaign</Text>
              <Text style={s.right}>{doc.campaign}</Text>
            </View>
          )}
        </View>

        {/* Items */}
        <View style={{ marginTop: 18 }}>
          <View style={[s.row, { borderBottomWidth: 0.75, borderColor: INK }]}>
            <Text style={[s.th, { width: 18 }]}>#</Text>
            <Text style={[s.th, { flex: 1 }]}>Description</Text>
            <Text style={[s.th, { width: 52 }]}>SAC</Text>
            <Text style={[s.th, { width: 30, textAlign: "right" }]}>Qty</Text>
            <Text style={[s.th, { width: 72, textAlign: "right" }]}>Rate</Text>
            <Text style={[s.th, { width: 80, textAlign: "right" }]}>Amount</Text>
          </View>
          {doc.items.map((it, i) => (
            <View key={i} style={[s.row, { borderBottomWidth: 0.5, borderColor: RULE }]} wrap={false}>
              <Text style={[s.td, s.muted, { width: 18 }]}>{i + 1}</Text>
              <Text style={[s.td, { flex: 1, paddingRight: 8 }]}>{it.description}</Text>
              <Text style={[s.td, s.mono, { width: 52 }]}>{it.sac ?? ""}</Text>
              <Text style={[s.td, s.mono, { width: 30, textAlign: "right" }]}>{it.quantity}</Text>
              <Text style={[s.td, s.mono, { width: 72, textAlign: "right" }]}>{formatINR(it.rate, { paise: true })}</Text>
              <Text style={[s.td, s.mono, { width: 80, textAlign: "right" }]}>{formatINR(it.amount, { paise: true })}</Text>
            </View>
          ))}
        </View>

        {/* Totals */}
        <View style={[s.row, { marginTop: 12, justifyContent: "space-between", alignItems: "center" }]} wrap={false}>
          <View style={{ paddingLeft: 20 }}>{doc.paid ? <Text style={s.stamp}>PAID</Text> : null}</View>
          <View style={{ width: 230 }}>
            <KeyVal k="Taxable value" v={formatINR(doc.taxable, { paise: true })} />
            {gst && intra && (
              <>
                <KeyVal k={`CGST @ ${half}`} v={formatINR(doc.cgst, { paise: true })} />
                <KeyVal k={`SGST @ ${half}`} v={formatINR(doc.sgst, { paise: true })} />
              </>
            )}
            {gst && !intra && <KeyVal k={`IGST @ ${formatPercent(doc.gstBps)}`} v={formatINR(doc.igst, { paise: true })} />}
            {doc.kind === "EXPORT" && <KeyVal k="IGST" v="0.00 (LUT)" />}
            <View style={[s.between, { borderTopWidth: 0.75, borderColor: INK, marginTop: 4, paddingTop: 5 }]}>
              <Text style={{ fontWeight: 700, fontSize: 10.5 }}>Total</Text>
              <Text style={[s.mono, { fontWeight: 500, fontSize: 10.5 }]}>{formatINR(doc.total, { paise: true })}</Text>
            </View>
            {/* Accounting double rule under the total. */}
            <View style={{ borderTopWidth: 0.75, borderBottomWidth: 0.75, borderColor: INK, marginTop: 2, height: 2.25 }} />
          </View>
        </View>
        <Text style={[s.muted, { marginTop: 8, textAlign: "right", fontSize: 8 }]}>{amountInWords(doc.total)}</Text>

        {doc.tdsExpected > 0 && (
          <View style={[s.box, { marginTop: 14, backgroundColor: PAPER }]} wrap={false}>
            <Text>
              TDS at {formatPercent(doc.tdsBps)} on the taxable value: <Text style={s.mono}>{formatINR(doc.tdsExpected, { paise: true })}</Text>.
              Net amount payable after TDS: <Text style={[s.mono, { fontWeight: 500 }]}>{formatINR(doc.total - doc.tdsExpected, { paise: true })}</Text>.
            </Text>
            <Text style={[s.muted, { marginTop: 2, fontSize: 7.5 }]}>Please share the TDS certificate (Form 16A) once deposited.</Text>
          </View>
        )}

        {/* Payment details + notes */}
        <View style={[s.row, { marginTop: 16, gap: 14 }]} wrap={false}>
          <View style={[s.box, { flex: 1 }]}>
            <Text style={s.label}>Pay to</Text>
            {seller.bankAccountName && <Text>{seller.bankAccountName}</Text>}
            {seller.bankAccountNumber && <Text>A/c no. <Text style={s.mono}>{seller.bankAccountNumber}</Text></Text>}
            {seller.bankIfsc && <Text>IFSC <Text style={s.mono}>{seller.bankIfsc}</Text></Text>}
            {seller.bankName && <Text style={s.muted}>{seller.bankName}</Text>}
            {seller.upiId && <Text style={{ marginTop: 3 }}>UPI <Text style={s.mono}>{seller.upiId}</Text></Text>}
            {!seller.bankAccountNumber && !seller.upiId && <Text style={s.muted}>Bank details on request.</Text>}
          </View>
          <View style={{ flex: 1 }}>
            {doc.notes && (
              <>
                <Text style={s.label}>Notes</Text>
                <Text style={s.muted}>{doc.notes}</Text>
              </>
            )}
            {doc.kind === "EXPORT" && <Text style={[s.muted, { marginTop: 6 }]}>{LUT_DECLARATION}</Text>}
            {seller.msmeRegistered && seller.udyamNumber && (
              <Text style={[s.muted, { marginTop: 6, fontSize: 7.5 }]}>
                Supplier is a registered micro/small enterprise, Udyam {seller.udyamNumber}. Under the MSMED Act, payments
                beyond 45 days attract compound interest at three times the RBI bank rate.
              </Text>
            )}
          </View>
        </View>

        {/* Signature */}
        <View style={{ marginTop: 26, alignItems: "flex-end" }} wrap={false}>
          <Text style={s.muted}>For {sellerName}</Text>
          <View style={{ height: 26 }} />
          <Text style={{ fontWeight: 600 }}>{seller.signatoryName || sellerName}</Text>
          <Text style={[s.muted, { fontSize: 7.5 }]}>Authorised signatory</Text>
        </View>

        <Text
          fixed
          style={{ position: "absolute", bottom: 24, left: 58, right: 40, fontSize: 7, color: MUTED, textAlign: "center" }}
          render={({ pageNumber, totalPages }) =>
            `This is a computer-generated invoice. ${totalPages > 1 ? `Page ${pageNumber} of ${totalPages}` : ""}`
          }
        />
      </Page>
    </Document>
  );
}

export async function renderInvoicePdf(doc: InvoiceDoc): Promise<Buffer> {
  registerFonts();
  return renderToBuffer(<InvoicePdf doc={doc} />);
}

export function invoiceFileName(doc: InvoiceDoc): string {
  const base = (doc.number ?? "draft-invoice").replace(/[^\w-]+/g, "-");
  return `${base}.pdf`;
}
