"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Plus } from "lucide-react";
import { navSections, sectionFor, isActive } from "@/components/nav-items";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CommandMenu } from "./command-menu";
import { AccountMenu } from "./account-menu";
import type { ShellData } from "./types";

function BellLink({ shell }: { shell: ShellData }) {
  const pathname = usePathname();
  const active = isActive(pathname, "/reminders");
  return (
    <Link
      href="/reminders"
      aria-label={`Reminders${shell.unread ? `, ${shell.unread} unread` : ""}`}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative grid size-10 shrink-0 place-items-center rounded-[12px] border-[1.5px] transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/45",
        active ? "border-foreground bg-foreground text-background" : "border-foreground/80 bg-card hover:bg-accent",
      )}
    >
      <Bell className="size-[1.05rem]" />
      {shell.unread > 0 && (
        <span className="bg-late-ink dark:bg-late ring-background absolute -top-1 -right-1 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[0.625rem] font-extrabold text-white ring-2 dark:text-[#1a0f0a]">
          {shell.unread > 99 ? "99+" : shell.unread}
        </span>
      )}
    </Link>
  );
}

/** The segmented pill nav of the desktop top bar. */
function SectionNav() {
  const pathname = usePathname();
  const current = sectionFor(pathname);
  return (
    <nav aria-label="Main" className="bg-card flex items-center gap-0.5 rounded-[16px] border-[1.5px] p-1">
      {navSections.map((s) => {
        const active = current?.key === s.key;
        return (
          <Link
            key={s.key}
            href={s.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-9 items-center rounded-[11px] px-3.5 text-sm font-bold whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/45",
              active ? "bg-foreground text-background" : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            {s.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppTopbar({ shell }: { shell: ShellData }) {
  return (
    <header className="bg-background/85 supports-backdrop-filter:bg-background/75 sticky top-0 z-30 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[84rem] items-center gap-2 px-4 sm:px-6 desk:h-[76px] desk:gap-5 desk:px-8">
        <Link
          href="/dashboard"
          aria-label="Dulypaid home"
          className="shrink-0 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/45"
        >
          <Logo size={30} />
        </Link>

        <div className="hidden min-w-0 desk:block">
          <SectionNav />
        </div>

        <div className="ml-auto flex items-center gap-2 desk:gap-2.5">
          <CommandMenu canWrite={shell.canWrite} />
          <BellLink shell={shell} />
          {shell.canWrite && (
            <Button
              render={<Link href="/deals/new" />}
              variant="brand"
              className="pop-press hidden shadow-pop-sm desk:inline-flex dark:shadow-none"
            >
              <Plus className="size-4" strokeWidth={2.6} />
              New deal
            </Button>
          )}
          <AccountMenu shell={shell} showName />
        </div>
      </div>
    </header>
  );
}

/** Pill tabs for a section's pages (Money: Invoices · Payments · …). */
export function SectionTabs() {
  const pathname = usePathname();
  const section = sectionFor(pathname);
  if (!section?.tabs) return null;
  return (
    <nav
      aria-label={section.label}
      className="scrollbar-none -mx-4 mb-7 flex gap-1.5 overflow-x-auto px-4 sm:-mx-6 sm:px-6 desk:mx-0 desk:mb-9 desk:px-0"
    >
      {section.tabs.map((t) => {
        const active = isActive(pathname, t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-9 shrink-0 items-center rounded-full border-[1.5px] px-4 text-[0.8125rem] font-bold whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/45",
              active
                ? "border-foreground bg-card text-foreground"
                : "text-muted-foreground hover:text-foreground border-transparent hover:bg-accent",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
