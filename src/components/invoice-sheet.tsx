import { amountInWords, formatINR, formatPercent } from "@/lib/money";
import { formatDay } from "@/lib/dates";
import { addressLines, docTitle, LUT_DECLARATION, placeOfSupplyLabel, type InvoiceDoc } from "@/lib/invoice-doc";
import { cn } from "@/lib/utils";

/** The invoice on paper, in HTML. Mirrors the PDF layout. */
export function InvoiceSheet({ doc, className }: { doc: InvoiceDoc; className?: string }) {
  const seller = doc.seller;
  const buyer = doc.buyer;
  const sellerName = seller.legalName || seller.name;
  const intra = doc.supplyType === "INTRA";
  const gst = intra || doc.supplyType === "INTER";
  return (
    <article
      className={cn(
        "margin-rule @container relative overflow-hidden rounded-2xl border bg-white py-8 pr-5 pl-11 text-[0.8125rem] text-[#17140f] shadow-[0_1px_2px_rgb(40_30_10/0.05),0_16px_40px_-20px_rgb(40_30_10/0.25)] sm:py-10 sm:pr-10 sm:pl-14",
        className,
      )}
    >
      <header className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="text-lg font-semibold tracking-tight">{sellerName}</div>
          {seller.legalName && seller.legalName !== seller.name && <div className="text-[#6b655a]">{seller.name}</div>}
          <div className="mt-2 text-[#6b655a]">
            {addressLines(seller).map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
          <div className="mt-2 space-y-0.5">
            {seller.gstin && (
              <div>
                GSTIN <span className="figure">{seller.gstin}</span>
              </div>
            )}
            {seller.pan && (
              <div>
                PAN <span className="figure">{seller.pan}</span>
              </div>
            )}
            {seller.udyamNumber && (
              <div>
                Udyam <span className="figure">{seller.udyamNumber}</span>
              </div>
            )}
          </div>
        </div>
        <div className="shrink-0 sm:text-right">
          <div className="text-base font-bold tracking-[0.18em] uppercase">{docTitle(doc.kind)}</div>
          {doc.kind === "BILL" && <div className="text-xs text-[#6b655a]">Supplier not registered under GST</div>}
          <dl className="mt-3 grid grid-cols-[auto_auto] justify-start gap-x-4 gap-y-0.5 sm:justify-end">
            <dt className="text-[#6b655a]">Invoice no.</dt>
            <dd className="figure">{doc.number ?? "DRAFT"}</dd>
            <dt className="text-[#6b655a]">Date</dt>
            <dd className="figure">{formatDay(doc.issueOn)}</dd>
            {doc.dueOn && (
              <>
                <dt className="text-[#6b655a]">Due</dt>
                <dd className="figure">{formatDay(doc.dueOn)}</dd>
              </>
            )}
            {(gst || doc.kind === "EXPORT") && (
              <>
                <dt className="text-[#6b655a]">Place of supply</dt>
                <dd>{placeOfSupplyLabel(doc.placeOfSupply)}</dd>
              </>
            )}
          </dl>
        </div>
      </header>

      <section className="mt-7 flex flex-col justify-between gap-4 rounded-xl border border-[#e2ddd1] p-4 sm:flex-row">
        <div className="min-w-0">
          <div className="label-caps text-[#6b655a]!">Bill to</div>
          <div className="mt-1 font-semibold">{buyer.legalName || buyer.name}</div>
          {buyer.legalName && buyer.legalName !== buyer.name && <div className="text-[#6b655a]">{buyer.name}</div>}
          <div className="text-[#6b655a]">
            {addressLines(buyer).map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
          {buyer.gstin && (
            <div className="mt-1">
              GSTIN <span className="figure">{buyer.gstin}</span>
            </div>
          )}
        </div>
        {doc.campaign && (
          <div className="sm:text-right">
            <div className="label-caps text-[#6b655a]!">Campaign</div>
            <div className="mt-1">{doc.campaign}</div>
          </div>
        )}
      </section>

      <div tabIndex={0} role="region" aria-label="Line items" className="mt-6 overflow-x-auto rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-[#17140f]/30">
        {/* On a narrow sheet SAC, qty and rate fold under the description, so the amount never scrolls out of sight. */}
        <table className="w-full @lg:min-w-[30rem]">
          <thead>
            <tr className="border-b border-[#17140f]">
              <th className="label-caps text-[#6b655a]! py-2 pr-2 text-left">#</th>
              <th className="label-caps text-[#6b655a]! py-2 pr-2 text-left">Description</th>
              <th className="label-caps text-[#6b655a]! hidden py-2 pr-2 text-left @lg:table-cell">SAC</th>
              <th className="label-caps text-[#6b655a]! hidden py-2 pr-2 text-right @lg:table-cell">Qty</th>
              <th className="label-caps text-[#6b655a]! hidden py-2 pr-2 text-right @lg:table-cell">Rate</th>
              <th className="label-caps text-[#6b655a]! py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {doc.items.map((it, i) => (
              <tr key={i} className="border-b border-[#eee9de] align-top">
                <td className="py-2.5 pr-2 text-[#6b655a]">{i + 1}</td>
                <td className="py-2.5 pr-2">
                  {it.description}
                  <div className="figure mt-0.5 text-xs text-[#6b655a] @lg:hidden">
                    SAC {it.sac} · {it.quantity} × {formatINR(it.rate, { paise: true })}
                  </div>
                </td>
                <td className="figure hidden py-2.5 pr-2 @lg:table-cell">{it.sac}</td>
                <td className="figure hidden py-2.5 pr-2 text-right @lg:table-cell">{it.quantity}</td>
                <td className="figure hidden py-2.5 pr-2 text-right @lg:table-cell">{formatINR(it.rate, { paise: true })}</td>
                <td className="figure py-2.5 text-right">{formatINR(it.amount, { paise: true })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between gap-6">
        <div className="pl-2">
          {doc.paid && <span className="stamp text-xl text-[#0d6e3f] sm:text-2xl">Paid</span>}
          {doc.status === "CANCELLED" && <span className="stamp text-lg text-[#b42a1c] sm:text-xl">Cancelled</span>}
        </div>
        <dl className="w-full max-w-[17rem] space-y-1">
          <Line k="Taxable value" v={formatINR(doc.taxable, { paise: true })} />
          {gst && intra && (
            <>
              <Line k={`CGST @ ${formatPercent(doc.gstBps / 2)}`} v={formatINR(doc.cgst, { paise: true })} />
              <Line k={`SGST @ ${formatPercent(doc.gstBps / 2)}`} v={formatINR(doc.sgst, { paise: true })} />
            </>
          )}
          {gst && !intra && <Line k={`IGST @ ${formatPercent(doc.gstBps)}`} v={formatINR(doc.igst, { paise: true })} />}
          {doc.kind === "EXPORT" && <Line k="IGST" v="0.00 (LUT)" />}
          <div className="flex items-baseline justify-between border-t border-[#17140f] pt-2 font-semibold">
            <dt>Total</dt>
            <dd className="figure border-b-[3px] border-double border-[#17140f] text-base">{formatINR(doc.total, { paise: true })}</dd>
          </div>
        </dl>
      </div>
      <p className="mt-2 text-right text-xs text-[#6b655a]">{amountInWords(doc.total)}</p>

      {doc.tdsExpected > 0 && (
        <p className="mt-5 rounded-xl bg-[#fbfaf6] p-3 text-xs leading-relaxed ring-1 ring-[#e2ddd1]">
          TDS at {formatPercent(doc.tdsBps)} on the taxable value: <span className="figure">{formatINR(doc.tdsExpected, { paise: true })}</span>. Net
          payable after TDS: <span className="figure font-semibold">{formatINR(doc.total - doc.tdsExpected, { paise: true })}</span>.
        </p>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[#e2ddd1] p-3 text-xs leading-relaxed">
          <div className="label-caps text-[#6b655a]!">Pay to</div>
          {seller.bankAccountName && <div className="mt-1">{seller.bankAccountName}</div>}
          {seller.bankAccountNumber && (
            <div>
              A/c <span className="figure">{seller.bankAccountNumber}</span>
            </div>
          )}
          {seller.bankIfsc && (
            <div>
              IFSC <span className="figure">{seller.bankIfsc}</span>
            </div>
          )}
          {seller.bankName && <div className="text-[#6b655a]">{seller.bankName}</div>}
          {seller.upiId && (
            <div className="mt-1">
              UPI <span className="figure">{seller.upiId}</span>
            </div>
          )}
          {!seller.bankAccountNumber && !seller.upiId && <div className="text-[#6b655a]">Add bank details in Settings → Invoicing.</div>}
        </div>
        <div className="text-xs leading-relaxed text-[#6b655a]">
          {doc.notes && <p className="whitespace-pre-wrap">{doc.notes}</p>}
          {doc.kind === "EXPORT" && <p className="mt-2">{LUT_DECLARATION}</p>}
          {seller.msmeRegistered && seller.udyamNumber && (
            <p className="mt-2">
              Registered micro/small enterprise ({seller.udyamNumber}). Payments beyond 45 days attract interest under the MSMED Act.
            </p>
          )}
        </div>
      </div>

      <footer className="mt-8 text-right">
        <div className="text-xs text-[#6b655a]">For {sellerName}</div>
        <div className="mt-6 font-semibold">{seller.signatoryName || sellerName}</div>
        <div className="text-xs text-[#6b655a]">Authorised signatory</div>
      </footer>
    </article>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-[#6b655a]">{k}</dt>
      <dd className="figure">{v}</dd>
    </div>
  );
}
