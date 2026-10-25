"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Building2, CreditCard, Database, FileText, SlidersHorizontal, UserRound, Users } from "lucide-react";
import { useActiveInView } from "@/lib/use-active-in-view";
import { cn } from "@/lib/utils";

export const SETTINGS = [
  { href: "/settings/profile", label: "Profile", icon: UserRound },
  { href: "/settings/business", label: "Business", icon: Building2 },
  { href: "/settings/invoicing", label: "Invoicing", icon: FileText },
  { href: "/settings/defaults", label: "Deal defaults", icon: SlidersHorizontal },
  { href: "/settings/notifications", label: "Notifications", icon: Bell },
  { href: "/settings/team", label: "Team", icon: Users },
  { href: "/settings/billing", label: "Billing", icon: CreditCard },
  { href: "/settings/data", label: "Data", icon: Database },
];

export function SettingsNav() {
  const pathname = usePathname();
  const ref = useActiveInView<HTMLElement>(pathname);
  return (
    <nav ref={ref} aria-label="Settings" className="-mx-4 overflow-x-auto px-4 scrollbar-none lg:mx-0 lg:overflow-visible lg:px-0">
      <ul className="flex w-max gap-1 lg:w-auto lg:flex-col">
        {SETTINGS.map((s) => {
          const active = pathname === s.href;
          return (
            <li key={s.href}>
              <Link
                href={s.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center gap-2.5 rounded-lg px-3 text-[0.8125rem] font-medium whitespace-nowrap transition-colors",
                  active
                    ? "bg-card text-foreground shadow-[0_0_0_1px_var(--border),0_1px_2px_0_rgb(40_30_10/0.05)]"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent/60",
                )}
              >
                <s.icon className="size-4" />
                {s.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
