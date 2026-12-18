import { Eye, ExternalLink } from "lucide-react";
import { CopyField } from "@/components/copy-field";
import { WhatsAppIcon } from "@/app/c/[handle]/wa-icon";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MarkSentLink } from "./mark-sent-link";

/** The brand-facing page: link to share, and whether the brand has opened it. */
export function BrandLinkCard({
  link,
  whatsapp,
  live,
  markSentId = null,
  views,
  firstViewed,
  lastViewed,
}: {
  link: string;
  whatsapp: string;
  live: boolean;
  /** Set while the invoice is unsent: sharing on WhatsApp marks it sent. */
  markSentId?: string | null;
  views: number;
  firstViewed: string | null;
  lastViewed: string | null;
}) {
  return (
    <section className="bg-card rounded-2xl border p-5" aria-labelledby="brand-link-title">
      <h2 id="brand-link-title" className="text-[0.9375rem] font-semibold tracking-tight">
        Brand link
      </h2>
      <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
        A page with the invoice, a UPI QR, your bank details and a PDF. The brand can mark it paid.
      </p>
      <CopyField label="Link" value={link} className="mt-3" />
      <div className="mt-3 grid grid-cols-2 gap-2">
        {live && (
          <MarkSentLink
            invoiceId={markSentId}
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: "whatsapp", size: "sm" }))}
          >
            <WhatsAppIcon className="size-4" /> WhatsApp
          </MarkSentLink>
        )}
        <a href={link} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "outline", size: "sm" }), !live && "col-span-2")}>
          <ExternalLink /> Preview
        </a>
      </div>
      <p className="text-muted-foreground mt-3 flex items-center gap-1.5 text-xs font-semibold">
        <Eye className="size-3.5" />
        {views === 0
          ? "Not opened by the brand yet"
          : `Opened ${views} time${views === 1 ? "" : "s"} · first ${firstViewed}${lastViewed && lastViewed !== firstViewed ? `, last ${lastViewed}` : ""}`}
      </p>
    </section>
  );
}
