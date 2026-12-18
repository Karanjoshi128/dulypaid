"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Grid2x2, LayoutDashboard, Handshake, Landmark, Plus, Settings2, Wallet, type LucideIcon } from "lucide-react";
import { moreGroups, sectionFor, isActive, type MoreGroup } from "@/components/nav-items";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { NextPaymentCard } from "./account-menu";
import type { ShellData } from "./types";

const tabClass =
  "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[16px] py-1.5 text-[0.6875rem] font-bold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#ff8db5]";

function Tab({ href, label, icon: Icon, active }: { href: string; label: string; icon: LucideIcon; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(tabClass, active ? "bg-white/12 text-white" : "text-[#d9c8b8] hover:text-white")}
    >
      <Icon className="size-5" />
      <span className="max-w-full truncate">{label}</span>
    </Link>
  );
}

/** Everything the tab bar doesn't link to, grouped like the desktop sections. */
function MoreSheet({
  shell,
  open,
  onOpenChange,
}: {
  shell: ShellData;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const pathname = usePathname();
  const close = () => onOpenChange(false);
  const groups: MoreGroup[] = [
    ...moreGroups(),
    {
      label: "Workspace",
      links: [
        { label: "Reminders", href: "/reminders", icon: Bell, badge: shell.unread },
        { label: "Settings", href: "/settings", icon: Settings2 },
      ],
    },
  ];
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[88dvh] gap-0 overflow-y-auto rounded-t-[28px] border-t-0 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]"
      >
        <span aria-hidden className="bg-foreground/15 mx-auto mb-4 h-1.5 w-12 shrink-0 rounded-full" />
        <SheetTitle className="font-display px-1 text-2xl font-semibold">More</SheetTitle>
        <nav aria-label="More pages" className="mt-2 space-y-4">
          {groups.map((g) => (
            <section key={g.label} aria-label={g.label}>
              <h3 className="label-caps px-1 pb-2">{g.label}</h3>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {g.links.map((l) => {
                const active = isActive(pathname, l.href);
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    onClick={close}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex min-h-[4.5rem] flex-col items-center justify-center gap-1.5 rounded-[18px] border-[1.5px] px-2 py-3 text-center text-[0.8125rem] font-bold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/45",
                      active ? "border-foreground bg-card" : "bg-card/60 hover:bg-card",
                    )}
                  >
                    <l.icon className="size-5" />
                    <span className="leading-tight">{l.label}</span>
                    {!!l.badge && (
                      <span className="bg-late-ink dark:bg-late absolute top-2 right-2 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[0.625rem] font-extrabold text-white dark:text-[#1a0f0a]">
                        {l.badge > 99 ? "99+" : l.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
              </div>
            </section>
          ))}
        </nav>
        <NextPaymentCard next={shell.nextPayment} overdue={shell.overdue} onNavigate={close} className="mt-4" />
      </SheetContent>
    </Sheet>
  );
}

/** The floating ink tab bar on phones and tablets. */
export function TabBar({ shell }: { shell: ShellData }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const section = sectionFor(pathname)?.key;
  const moreActive = !open && !["home", "deals", "money", "tax"].includes(section ?? "") && !isActive(pathname, "/deals/new");
  return (
    <>
      <nav
        aria-label="Quick"
        className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] z-40 mx-auto flex h-[68px] max-w-md items-center gap-1 rounded-[24px] bg-[#25170e] p-1.5 shadow-[0_12px_32px_-8px_rgb(37_23_14/0.45)] desk:hidden dark:bg-[#2e2219] dark:ring-1 dark:ring-white/10"
      >
        <Tab href="/dashboard" label="Home" icon={LayoutDashboard} active={section === "home"} />
        <Tab href="/deals" label="Deals" icon={Handshake} active={section === "deals"} />
        {shell.canWrite && (
          <Link
            href="/deals/new"
            aria-label="New deal"
            className="bg-brand grid h-[52px] w-[56px] shrink-0 place-items-center rounded-[18px] text-[#25170e] transition-transform outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-95"
          >
            <Plus className="size-6" strokeWidth={2.6} />
          </Link>
        )}
        <Tab href="/invoices" label="Money" icon={Wallet} active={section === "money"} />
        <Tab href="/tax" label="Tax" icon={Landmark} active={section === "tax"} />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={open}
          className={cn(tabClass, moreActive || open ? "bg-white/12 text-white" : "text-[#d9c8b8] hover:text-white")}
        >
          <span className="relative">
            <Grid2x2 className="size-5" />
            {shell.unread > 0 && <span className="bg-brand absolute -top-0.5 -right-1 size-2 rounded-full" />}
          </span>
          More
        </button>
      </nav>
      <MoreSheet shell={shell} open={open} onOpenChange={setOpen} />
    </>
  );
}
