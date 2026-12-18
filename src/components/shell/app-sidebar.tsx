"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { useTheme } from "next-themes";
import { ChevronsUpDown, LogOut, Monitor, Moon, Plus, Settings2, ShieldCheck, Sun } from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/logo";
import { navGroups, navItems, isActive } from "@/components/nav-items";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/page-header";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDayShort } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";
import { initialsOf, type ShellData } from "./types";

/** The grouped navigation. `compact` renders the icon rail below 1280px. */
export function NavList({
  compact = false,
  unread,
  onNavigate,
  layoutGroup = "nav",
}: {
  compact?: boolean;
  unread: number;
  onNavigate?: () => void;
  layoutGroup?: string;
}) {
  const pathname = usePathname();
  return (
    <div className="flex flex-col gap-3.5">
      {navGroups.map((group, gi) => (
        <div key={group.key}>
          <div className={cn("label-caps px-3 pb-1.5", compact && "hidden shell-xl:block")}>{group.label}</div>
          {compact && gi > 0 && <div className="bg-border mx-auto mb-2.5 h-px w-6 shell-xl:hidden" />}
          <ul className="space-y-0.5">
            {navItems
              .filter((i) => i.group === group.key)
              .map((item) => {
                const active = isActive(pathname, item.href);
                const badge = item.href === "/reminders" && unread > 0 ? unread : 0;
                const link = (
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    // The icon rail hides the text label, so the link needs its name spelled out.
                    aria-label={compact ? (badge > 0 ? `${item.label}, ${badge} unread` : item.label) : undefined}
                    className={cn(
                      "group/nav relative flex h-8 items-center gap-3 rounded-lg px-3 text-[0.8125rem] font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/30",
                      compact && "justify-center px-0 shell-xl:justify-start shell-xl:px-3",
                      active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId={`${layoutGroup}-active`}
                        className="bg-sidebar-accent absolute inset-0 rounded-lg shadow-[0_0_0_1px_var(--sidebar-border),0_1px_3px_0_rgb(40_30_10/0.06)]"
                        transition={{ type: "spring", stiffness: 520, damping: 42 }}
                      >
                        <span className="bg-brand absolute top-2 bottom-2 left-0 w-[2px] rounded-full" />
                      </motion.span>
                    )}
                    <span className="relative">
                      <item.icon
                        className={cn(
                          "size-[1.05rem] transition-colors",
                          active ? "text-foreground" : "group-hover/nav:text-foreground",
                        )}
                      />
                      {badge > 0 && compact && (
                        <span className="bg-late absolute -top-1.5 -right-2 grid h-4 min-w-4 place-items-center rounded-full px-1 font-mono text-[0.5625rem] font-semibold text-white dark:text-background shell-xl:hidden">
                          {badge > 99 ? "99" : badge}
                        </span>
                      )}
                    </span>
                    <span className={cn("relative flex-1", compact && "hidden shell-xl:inline")}>{item.label}</span>
                    {badge > 0 && (
                      <span
                        className={cn(
                          "bg-late relative grid h-5 min-w-5 place-items-center rounded-full px-1.5 font-mono text-[0.625rem] font-semibold text-white dark:text-background",
                          compact && "hidden shell-xl:grid",
                        )}
                      >
                        {badge > 99 ? "99+" : badge}
                      </span>
                    )}
                  </Link>
                );
                return (
                  <li key={item.href}>
                    {compact ? (
                      <Tooltip>
                        <TooltipTrigger render={link} />
                        <TooltipContent side="right" className="shell-xl:hidden">
                          {item.label}
                        </TooltipContent>
                      </Tooltip>
                    ) : (
                      link
                    )}
                  </li>
                );
              })}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** What lands in the bank next. */
export function NextPaymentCard({
  next,
  overdue,
  onNavigate,
  className,
}: {
  next: ShellData["nextPayment"];
  overdue: number;
  onNavigate?: () => void;
  className?: string;
}) {
  if (overdue > 0) {
    return (
      <Link
        href="/payments?status=OVERDUE"
        onClick={onNavigate}
        className={cn(
          "border-late/30 bg-late/[0.06] hover:bg-late/10 block rounded-xl border p-3.5 transition-colors",
          className,
        )}
      >
        <span className="label-caps text-late-ink flex items-center gap-1.5">
          <span className="tally text-late" data-live="true" />
          Overdue
        </span>
        <p className="mt-1.5 text-sm font-medium">
          {overdue} {overdue === 1 ? "payment is" : "payments are"} late
        </p>
        <p className="text-muted-foreground mt-0.5 text-xs">Send a nudge from Payments.</p>
      </Link>
    );
  }
  if (!next) {
    return (
      <div className={cn("rounded-xl border border-dashed p-3.5", className)}>
        <div className="label-caps flex items-center gap-1.5">
          <span className="tally text-muted-foreground/40" />
          Next payment
        </div>
        <p className="mt-1.5 text-sm font-medium">Nothing pending</p>
        <p className="text-muted-foreground mt-0.5 text-xs">Issue an invoice to start the clock.</p>
      </div>
    );
  }
  return (
    <Link
      href={next.href}
      onClick={onNavigate}
      className={cn(
        "bg-card hover:bg-accent/60 block rounded-xl border p-3.5 shadow-[0_1px_2px_0_rgb(40_30_10/0.04)] transition-colors",
        className,
      )}
    >
      <span className="label-caps flex items-center gap-1.5">
        <span className={cn("tally", next.daysLeft <= 5 ? "text-due" : "text-paid")} data-live={next.daysLeft <= 5 || undefined} />
        Next payment
      </span>
      <div className="figure mt-2 text-[1.35rem] leading-none font-medium tracking-tight">{formatINR(next.amount)}</div>
      <div className="text-muted-foreground mt-1.5 truncate text-xs">
        {next.brand} · {formatDayShort(next.dueOn)}
        {next.daysLeft === 0 ? " · today" : next.daysLeft > 0 ? ` · in ${next.daysLeft}d` : ""}
      </div>
    </Link>
  );
}

export function UserMenu({ shell, compact = false }: { shell: ShellData; compact?: boolean }) {
  const { theme, setTheme } = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "hover:bg-sidebar-accent aria-expanded:bg-sidebar-accent flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left transition-colors outline-none hover:shadow-[0_0_0_1px_var(--sidebar-border)] focus-visible:ring-3 focus-visible:ring-ring/30",
          compact && "justify-center shell-xl:justify-start",
        )}
        aria-label="Account menu"
      >
        <span className="bg-foreground text-background grid size-8 shrink-0 place-items-center rounded-lg font-mono text-[0.6875rem] font-semibold tracking-wider">
          {initialsOf(shell.user.name, shell.user.email)}
        </span>
        <span className={cn("min-w-0 flex-1", compact && "hidden shell-xl:block")}>
          <span className="block truncate text-[0.8125rem] leading-tight font-medium">
            {shell.user.name || shell.user.email.split("@")[0]}
          </span>
          <span className="text-muted-foreground block truncate text-xs leading-tight">
            {shell.roleLabel} · {shell.planLabel}
          </span>
        </span>
        <ChevronsUpDown className={cn("text-muted-foreground size-3.5 shrink-0", compact && "hidden shell-xl:block")} />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="font-normal">
            <span className="text-foreground block truncate text-sm font-medium">{shell.user.name || "Signed in"}</span>
            <span className="block truncate">{shell.user.email}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/settings" />}>
          <Settings2 /> Settings
        </DropdownMenuItem>
        {shell.isPlatformAdmin && (
          <DropdownMenuItem render={<Link href="/admin" />}>
            <ShieldCheck /> Platform admin
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Theme</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={(v) => setTheme(String(v))}>
            <DropdownMenuRadioItem value="light">
              <Sun /> Light
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dark">
              <Moon /> Dark
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="system">
              <Monitor /> System
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => {
            const f = document.createElement("form");
            f.method = "POST";
            f.action = "/logout";
            document.body.appendChild(f);
            f.submit();
          }}
        >
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppSidebar({ shell }: { shell: ShellData }) {
  return (
    <aside className="sticky top-0 hidden h-dvh shrink-0 flex-col py-3 pr-2 pl-3 shell:flex shell:w-[76px] shell-xl:w-[248px]">
      <div className="flex h-10 items-center justify-center px-2 shell-xl:justify-start">
        <Link href="/dashboard" aria-label="Overview" className="rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/30">
          <span className="shell-xl:hidden">
            <LogoMark size={30} />
          </span>
          <span className="hidden shell-xl:block">
            <Logo size={28} />
          </span>
        </Link>
      </div>

      {shell.canWrite && (
        <Button
          render={<Link href="/deals/new" />}
          className="mt-5 h-10 w-full justify-center px-0 shell-xl:justify-between shell-xl:px-3"
          aria-label="New deal"
        >
          <span className="flex items-center gap-2">
            <Plus className="size-4" />
            <span className="hidden shell-xl:inline">New deal</span>
          </span>
          <Kbd className="hidden border-white/20 bg-white/10 text-current/80 shadow-none shell-xl:inline-flex dark:border-black/15 dark:bg-black/10">
            N
          </Kbd>
        </Button>
      )}

      <nav aria-label="Main" className="mt-5 -mr-2 flex-1 overflow-y-auto pr-2 pb-3">
        <NavList compact unread={shell.unread} />
      </nav>

      <NextPaymentCard next={shell.nextPayment} overdue={shell.overdue} className="mb-3 hidden shell-xl:tall:block" />
      <UserMenu shell={shell} compact />
    </aside>
  );
}
