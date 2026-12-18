import { cn } from "@/lib/utils";
import { APP_DOMAIN } from "@/lib/brand";

const STATS: [string, string][] = [
  ["2.4L", "Instagram"],
  ["86K", "YouTube"],
  ["6.1%", "Engagement"],
];

const RATES: [string, string][] = [
  ["Instagram Reel", "from ₹80,000"],
  ["Story set (3)", "from ₹25,000"],
  ["YouTube integration", "from ₹1,50,000"],
];

/**
 * A phone showing a sample public media kit (the D4 phone kit), for the landing
 * page. Sample data, so it's hidden from assistive tech; the section copy says
 * what the feature does.
 */
export function MediaKitMock({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "bg-card text-card-foreground pop w-[19rem] max-w-full overflow-hidden rounded-[36px] pb-5 select-none",
        className,
      )}
    >
      <div className="relative h-36 bg-[linear-gradient(160deg,#ff4f8b,#ffb21e)]">
        <span className="absolute right-4 bottom-3 rounded-full bg-white/90 px-2.5 py-1 text-[0.6875rem] font-bold text-[#25170e]">
          {APP_DOMAIN}/c/aanya
        </span>
        <span className="font-display border-card absolute -bottom-10 left-5 grid size-20 -rotate-4 place-items-center rounded-[26px] border-4 bg-[#25170e] text-3xl font-bold text-[#fbefe2]">
          AK
        </span>
      </div>
      <div className="px-5 pt-12">
        <div className="font-display text-[1.625rem] leading-tight font-semibold tracking-[-0.02em]">Aanya Kapoor</div>
        <div className="text-muted-foreground text-[0.8125rem] font-semibold">Beauty &amp; skincare · Mumbai · Hindi + English</div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {STATS.map(([v, k]) => (
            <div key={k} className="bg-background rounded-2xl px-2.5 py-2">
              <div className="figure-display text-lg leading-tight">{v}</div>
              <div className="text-muted-foreground text-[0.625rem] font-bold">{k}</div>
            </div>
          ))}
        </div>
        <div className="mt-4 text-sm font-extrabold">Rates</div>
        <div className="mt-1">
          {RATES.map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-3 border-b-[1.5px] border-dashed py-2 text-[0.8125rem]">
              <span className="font-semibold">{k}</span>
              <span className="figure-display text-sm">{v}</span>
            </div>
          ))}
        </div>
        <div className="bg-brand text-brand-foreground mt-4 grid h-11 place-items-center rounded-2xl border-2 border-[#25170e] text-[0.9375rem] font-bold dark:border-transparent">
          Work with Aanya
        </div>
      </div>
    </div>
  );
}
