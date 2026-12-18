import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { APP_NAME } from "@/lib/brand";
import { DealSplitCard } from "@/components/marketing/ledger-specimen";
import { formatINR } from "@/lib/money";
import {
  SAMPLE_DEAL,
  KeepSticker,
  LateDealSticker,
  LilacSticker,
  ReceivedSticker,
  WhatsAppSticker,
} from "@/components/marketing/stickers";

/** The landing's stickers, as a tidy two-column collage. */
function StickerCollage() {
  return (
    <div aria-hidden className="grid max-w-[34rem] grid-cols-2 items-start gap-x-5 gap-y-6">
      <LateDealSticker className="mt-5 -rotate-4" />
      <KeepSticker className="rotate-3" />
      <WhatsAppSticker className="rotate-2" />
      <ReceivedSticker className="mt-3 -rotate-3" />
      <LilacSticker className="col-span-2 -mt-1 -rotate-2 justify-self-center" />
    </div>
  );
}

/** The deal split, with two stickers pinned to it. */
function SplitArt() {
  return (
    <div aria-hidden className="relative max-w-[26rem] pt-6 pb-10">
      <LilacSticker className="absolute -top-1 right-0 z-10 rotate-3" />
      <DealSplitCard className="pop -rotate-1" />
      <div className="bg-whatsapp pop absolute -bottom-1 left-6 z-10 rotate-[-3deg] rounded-2xl px-4 py-2 text-sm font-extrabold text-[#06290f]">
        Reminder sent to Riya
      </div>
    </div>
  );
}

/**
 * Split layout for sign-in and onboarding: a pink Studio panel with a sticker
 * collage on the left (desktop only), the form on cream on the right.
 */
export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
  art = "stickers",
}: {
  eyebrow: React.ReactNode;
  title: React.ReactNode;
  description: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** What the panel shows: the landing stickers, or the deal split (onboarding). */
  art?: "stickers" | "split";
}) {
  return (
    <main className="bg-background grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between gap-10 overflow-hidden bg-[#ffe1ec] p-10 lg:flex xl:p-14 dark:bg-[#2a1520]">
        <Link href="/" aria-label={`${APP_NAME} home`} className="relative w-fit rounded-lg">
          <Logo size={30} />
        </Link>

        <div className="relative max-w-xl">
          <p className="headline text-[2.75rem] leading-[1.02] xl:text-[3.5rem]">
            Every rupee of every deal, <em>accounted for.</em>
          </p>
          <p className="text-foreground/75 mt-4 max-w-md text-[0.9375rem] leading-relaxed">
            Agency fee, TDS, GST and the 45-day wait, worked out before the brand pays. Then a reminder the day it
            doesn&apos;t.
          </p>
          <div className="mt-10">{art === "split" ? <SplitArt /> : <StickerCollage />}</div>
        </div>

        <p className="text-foreground/70 relative text-xs font-semibold">
          Built for Indian creators and the managers who run their deals.
        </p>
      </aside>

      <section className="relative flex flex-col px-5 py-6 sm:px-10 sm:py-8">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label={`${APP_NAME} home`} className="rounded-lg lg:invisible">
            <Logo size={28} />
          </Link>
          <Link
            href="/"
            className="text-muted-foreground hover:text-foreground -my-2 rounded-md py-2 text-sm font-semibold transition-colors"
          >
            What is this?
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          {/* Below the split layout, a small sticker pair keeps the Studio feel. */}
          <div aria-hidden className="mb-8 flex flex-wrap items-center gap-2.5 lg:hidden">
            <span className="pop-sm bg-mari -rotate-3 rounded-xl px-2.5 py-1.5 text-[0.8125rem] font-extrabold whitespace-nowrap text-[#25170e] sm:px-3 sm:text-sm">
              You keep {formatINR(SAMPLE_DEAL.netReceivable)}
            </span>
            <span className="pop-sm bg-lilac rotate-2 rounded-xl px-2.5 py-1.5 text-[0.8125rem] font-extrabold whitespace-nowrap text-[#25170e] sm:px-3 sm:text-sm">
              Hum yaad dilayenge.
            </span>
          </div>
          <div className="label-caps flex items-center gap-2">{eyebrow}</div>
          <h1 className="headline mt-3 text-[2.5rem] sm:text-[2.75rem]">{title}</h1>
          <p className="text-muted-foreground mt-3 text-[0.9375rem] leading-relaxed">{description}</p>
          <div className="mt-9">{children}</div>
        </div>

        {footer && <div className="text-muted-foreground text-center text-xs">{footer}</div>}
      </section>
    </main>
  );
}
