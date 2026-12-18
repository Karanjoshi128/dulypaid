import Link from "next/link";
import { ArrowRight, Check, Clock, ReceiptText } from "lucide-react";
import { BrandMonogram } from "@/components/bits";
import { cn } from "@/lib/utils";

export type CardTone = "late" | "due" | "todo" | "paid" | "plain";

export interface BoardCard {
  id: string;
  brand: string;
  title: string;
  /** Display amount, already formatted ("₹1,00,000" or "Barter"). */
  amount: string;
  note: string;
  tone: CardTone;
  /** The one card on the board that matters most gets the hard ink shadow. */
  pop?: boolean;
}

export interface BoardColumn {
  key: string;
  title: string;
  /** "Live, not paid" sits on a pink wash. */
  tinted?: boolean;
  cards: BoardCard[];
  /** Cards in the column before capping. */
  total: number;
  empty: string;
  moreHref: string;
}

const TAG: Record<CardTone, string> = {
  late: "bg-late/12 text-late-ink dark:bg-late/18",
  due: "bg-due/18 text-due-ink dark:bg-due/16",
  todo: "bg-foreground text-background",
  paid: "bg-paid/12 text-paid-ink dark:bg-paid/16",
  plain: "bg-muted text-muted-foreground",
};

function Tag({ tone, children }: { tone: CardTone; children: React.ReactNode }) {
  const Icon = tone === "late" ? Clock : tone === "todo" ? ReceiptText : tone === "paid" ? Check : null;
  return (
    <span
      className={cn(
        "inline-flex h-6 max-w-full shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-bold whitespace-nowrap",
        TAG[tone],
      )}
    >
      {Icon && <Icon className="size-3 shrink-0" strokeWidth={2.4} aria-hidden />}
      <span className="truncate">{children}</span>
    </span>
  );
}

/** A brand card on the board (D4 `dealcard`): monogram, brand, deal, amount, status. */
export function DealCard({ card }: { card: BoardCard }) {
  return (
    <Link
      href={`/deals/${card.id}`}
      className={cn(
        "bg-card block rounded-[18px] p-3.5 transition-[border-color,transform,box-shadow] outline-none focus-visible:ring-3 focus-visible:ring-ring/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        card.pop ? "pop-sm pop-press" : "hover:border-foreground/30 border-[1.5px]",
      )}
    >
      <span className="flex items-center gap-2.5">
        <BrandMonogram name={card.brand} />
        <span className="min-w-0">
          <span className="block truncate text-[0.9375rem] leading-tight font-bold">{card.brand}</span>
          <span className="text-muted-foreground mt-0.5 block truncate text-xs">{card.title}</span>
        </span>
      </span>
      {/* Four narrow columns on small laptops: stack amount over status so every card lines up. */}
      <span className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-2 lg:max-xl:flex-col lg:max-xl:items-start">
        <span className="figure-display text-lg leading-none">{card.amount}</span>
        <Tag tone={card.tone}>{card.note}</Tag>
      </span>
    </Link>
  );
}

/** Talking · Creating · Live, not paid · Paid. Stacks on phones, 2×2 on tablets, four across on desktop. */
export function DealBoard({ columns }: { columns: BoardColumn[] }) {
  return (
    <section aria-labelledby="board-title">
      <h2 id="board-title" className="sr-only">
        Deal board
      </h2>
      <div className="grid items-start gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {columns.map((col) => (
          <div
            key={col.key}
            className={cn("flex min-w-0 flex-col gap-2.5 rounded-[22px] p-3", col.tinted ? "bg-brand/10 dark:bg-brand/[0.09]" : "bg-canvas")}
          >
            <div className="flex items-center justify-between gap-2 px-1 pt-0.5">
              <h3 className="truncate text-[0.9375rem] font-extrabold">{col.title}</h3>
              <span className="bg-card grid h-6 min-w-6 place-items-center rounded-full px-2 text-xs font-bold">
                <span aria-hidden>{col.total}</span>
                <span className="sr-only">
                  {col.total} deal{col.total === 1 ? "" : "s"}
                </span>
              </span>
            </div>
            {col.cards.length === 0 ? (
              <p className="text-muted-foreground border-foreground/15 rounded-[18px] border-[1.5px] border-dashed px-3.5 py-5 text-center text-xs font-semibold">
                {col.empty}
              </p>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {col.cards.map((c) => (
                  <li key={c.id}>
                    <DealCard card={c} />
                  </li>
                ))}
              </ul>
            )}
            {col.total > col.cards.length && (
              <Link
                href={col.moreHref}
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 self-start rounded-md px-1 text-xs font-bold"
              >
                {col.total - col.cards.length} more in {col.title} <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
