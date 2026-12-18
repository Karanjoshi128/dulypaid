import Link from "next/link";
import { ChevronRight, Clock, Landmark, MessageCircle, Plus, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { brandTint, initialsFor } from "@/components/bits";
import { cn } from "@/lib/utils";

/** The three things worth doing today, worked out from real data. Any of them may be missing. */
export interface HeroActions {
  /** The brand that is most overdue, and the invoice whose page holds the payment reminder. */
  late: {
    brand: string;
    href: string;
    /** wa.me link with the payment reminder typed in; null for read-only members. */
    whatsapp: string | null;
    amount: string;
    detail: string;
    daysLate: number;
  } | null;
  /** The oldest delivered deal with no invoice yet. */
  invoice: { brand: string; href: string; detail: string } | null;
  /** The next tax deadline that isn't marked filed. */
  tax: { short: string; title: string; detail: string } | null;
  /** Empty workspace: the first step. */
  newDeal: boolean;
  canWrite: boolean;
}

/** WhatsApp with the reminder typed in, or the invoice page when there's no invoice number yet. */
function nudgeTarget(late: NonNullable<HeroActions["late"]>) {
  return late.whatsapp ? (
    <a href={late.whatsapp} target="_blank" rel="noopener noreferrer" />
  ) : (
    <Link href={late.href} />
  );
}

// Small laptops: three buttons share ~600px, so trim their padding to keep one row.
const tight = "lg:max-xl:px-3.5";

/** Desktop: a row of chunky buttons under the money sentence (D4 dashboard). */
export function ActionButtons({ a, className }: { a: HeroActions; className?: string }) {
  if (!a.late && !a.invoice && !a.tax && !a.newDeal) return null;
  return (
    <div className={cn("flex flex-wrap gap-2.5", className)}>
      {a.late &&
        (a.canWrite ? (
          <Button variant="whatsapp" size="lg" className={tight} render={nudgeTarget(a.late)}>
            <MessageCircle aria-hidden /> Nudge {a.late.brand}
          </Button>
        ) : (
          <Button variant="outline" size="lg" className={tight} render={<Link href={a.late.href} />}>
            <Clock aria-hidden /> {a.late.brand} invoice
          </Button>
        ))}
      {a.invoice && (
        <Button variant="outline" size="lg" className={tight} render={<Link href={a.invoice.href} />}>
          <ReceiptText aria-hidden /> Invoice {a.invoice.brand}
        </Button>
      )}
      {a.tax && (
        <Button variant="outline" size="lg" className={tight} render={<Link href="/tax" />}>
          <Landmark aria-hidden /> {a.tax.short}
        </Button>
      )}
      {a.newDeal && (
        <Button variant="brand" size="lg" className={cn(tight, "pop-press shadow-pop-sm")} render={<Link href="/deals/new" />}>
          <Plus aria-hidden /> Add your first deal
        </Button>
      )}
    </div>
  );
}

function RowLink({
  href,
  icon: Icon,
  iconClass,
  title,
  detail,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  iconClass: string;
  title: string;
  detail: string;
}) {
  return (
    <Link
      href={href}
      className="bg-card hover:border-foreground/30 flex items-center gap-3 rounded-[22px] border-[1.5px] p-3.5 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/45"
    >
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-[12px]", iconClass)}>
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{title}</span>
        <span className="text-muted-foreground block truncate text-xs font-medium">{detail}</span>
      </span>
      <ChevronRight className="text-muted-foreground size-[18px] shrink-0" aria-hidden />
    </Link>
  );
}

/** Phone and tablet: the late brand as a pop card with the nudge, then one row per other action (D4 phone home). */
export function ActionCards({ a, className }: { a: HeroActions; className?: string }) {
  if (!a.late && !a.invoice && !a.tax && !a.newDeal) return null;
  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      {a.late && (
        <div className={cn("pop tint-bg rounded-[22px] p-4", brandTint(a.late.brand))}>
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 font-extrabold">
              {a.late.brand} · <span className="whitespace-nowrap">{a.late.amount}</span>
            </p>
            <span className="bg-card text-late-ink inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-bold whitespace-nowrap">
              <Clock className="size-3" strokeWidth={2.4} aria-hidden />
              {a.late.daysLate}d late
            </span>
          </div>
          <p className="mt-1 text-[0.8125rem] leading-snug font-medium">{a.late.detail}</p>
          {a.canWrite ? (
            <Button variant="whatsapp" size="lg" className="mt-3 w-full" render={nudgeTarget(a.late)}>
              <MessageCircle aria-hidden /> Nudge {a.late.brand}
            </Button>
          ) : (
            <Button variant="outline" size="lg" className="mt-3 w-full" render={<Link href={a.late.href} />}>
              Open the invoice
            </Button>
          )}
        </div>
      )}
      {a.invoice && (
        <RowLink
          href={a.invoice.href}
          icon={ReceiptText}
          iconClass="tint-2 tint-bg"
          title={`Invoice ${a.invoice.brand}`}
          detail={a.invoice.detail}
        />
      )}
      {a.tax && <RowLink href="/tax" icon={Landmark} iconClass="bg-due/18 text-due-ink dark:bg-due/16" title={a.tax.title} detail={a.tax.detail} />}
      {a.newDeal && (
        <Button variant="brand" size="lg" className="pop-press shadow-pop-sm w-full" render={<Link href="/deals/new" />}>
          <Plus aria-hidden /> Add your first deal
        </Button>
      )}
    </div>
  );
}

export interface Story {
  id: string;
  brand: string;
  status: string;
  ring: string;
}

/** Phone: brands in motion as story circles; the ring colour says where each stands (the name says it too). */
export function BrandStories({ stories, className }: { stories: Story[]; className?: string }) {
  if (stories.length === 0) return null;
  return (
    <nav aria-label="Brands in motion" className={cn("-mx-4 sm:-mx-6", className)}>
      <ul className="scrollbar-none flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pt-0.5 pb-1 sm:scroll-px-6 sm:px-6">
        {stories.map((s) => (
          <li key={s.id} className="w-16 shrink-0 snap-start">
            <Link
              href={`/deals/${s.id}`}
              aria-label={`${s.brand}: ${s.status}`}
              className="group block rounded-2xl text-center outline-none focus-visible:ring-3 focus-visible:ring-ring/45"
            >
              <span className={cn("mx-auto grid size-[60px] place-items-center rounded-full border-[3px]", s.ring)}>
                <span
                  className={cn(
                    "tint-bg grid size-12 place-items-center rounded-full text-sm font-extrabold transition-transform group-hover:scale-105",
                    brandTint(s.brand),
                  )}
                >
                  {initialsFor(s.brand)}
                </span>
              </span>
              <span className="mt-1 block truncate text-[0.6875rem] font-semibold">{s.brand.split(/\s+/)[0]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export interface Stat {
  k: string;
  v: string;
  sub: string;
  href: string;
  tone?: string;
}

/** The year's key numbers, kept compact: inline under the actions on desktop, a 2×2 grid on phones. */
export function StatStrip({ stats, variant, className }: { stats: Stat[]; variant: "inline" | "grid"; className?: string }) {
  return (
    <ul
      className={cn(
        variant === "inline" ? "flex flex-wrap gap-x-7 gap-y-3 border-t-[1.5px] border-dashed pt-4" : "grid grid-cols-2 gap-2.5",
        className,
      )}
    >
      {stats.map((s) => (
        <li key={s.k} className="min-w-0">
          <Link
            href={s.href}
            className={cn(
              "group block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/45",
              variant === "grid" && "bg-card hover:border-foreground/30 h-full rounded-[18px] border-[1.5px] p-3.5 transition-colors",
            )}
          >
            <span className="label-caps block truncate">{s.k}</span>
            <span className={cn("figure-display mt-1 block text-[1.375rem] leading-tight", s.tone)}>{s.v}</span>
            <span className={cn("text-muted-foreground block text-xs font-medium", variant === "inline" ? "truncate" : "text-pretty")}>{s.sub}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
