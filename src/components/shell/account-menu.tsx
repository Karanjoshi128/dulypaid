"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Check, ChevronDown, LogOut, Monitor, Moon, Plus, Settings2, ShieldCheck, Sun } from "lucide-react";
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
import { switchWorkspace } from "@/app/(app)/shell-actions";
import { formatDayShort } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";
import { initialsOf, type ShellData } from "./types";

export function signOut() {
  const f = document.createElement("form");
  f.method = "POST";
  f.action = "/logout";
  document.body.appendChild(f);
  f.submit();
}

/** The pink avatar: account, workspaces, settings, theme and sign out. */
export function AccountMenu({ shell, showName = false }: { shell: ShellData; showName?: boolean }) {
  const { theme, setTheme } = useTheme();
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex items-center gap-2 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          showName && "hover:bg-accent aria-expanded:bg-accent py-0.5 pr-2.5 pl-0.5 transition-colors",
        )}
      >
        <span className="sr-only">Account and workspaces, {shell.workspace.name}</span>
        <span aria-hidden className="bg-brand text-brand-foreground grid size-10 shrink-0 place-items-center rounded-full text-[0.8125rem] font-extrabold">
          {initialsOf(shell.user.name, shell.user.email)}
        </span>
        {showName && (
          <>
            <span aria-hidden className="hidden max-w-36 min-w-0 text-left 2xl:block">
              <span className="block truncate text-[0.8125rem] leading-tight font-bold">{shell.workspace.name}</span>
              <span className="text-muted-foreground block truncate text-xs leading-tight font-medium">
                {shell.roleLabel} · {shell.planLabel}
              </span>
            </span>
            <ChevronDown className="text-muted-foreground hidden size-3.5 shrink-0 2xl:block" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="font-normal">
            <span className="text-foreground block truncate text-sm font-bold">{shell.user.name || "Signed in"}</span>
            <span className="block truncate">{shell.user.email}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
          {shell.workspaces.map((w) => (
            <DropdownMenuItem
              key={w.id}
              disabled={pending}
              onClick={() =>
                w.id !== shell.workspace.id &&
                start(async () => {
                  await switchWorkspace(w.id);
                  router.push("/dashboard");
                  router.refresh();
                })
              }
            >
              <span className="tint-0 tint-bg grid size-5 shrink-0 place-items-center rounded-md text-[0.625rem] font-extrabold uppercase">
                {w.name.slice(0, 1)}
              </span>
              <span className="min-w-0 flex-1 truncate">{w.name}</span>
              {w.id === shell.workspace.id && <Check className="size-3.5" />}
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem render={<Link href="/onboarding?new=1" />}>
            <Plus /> Add a creator workspace
          </DropdownMenuItem>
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
        <DropdownMenuItem onClick={signOut}>
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** What lands in the bank next, or how many payments are late. */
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
        className={cn("bg-card pop-sm block rounded-[18px] p-4 transition-colors", className)}
      >
        <span className="label-caps text-late-ink flex items-center gap-1.5">
          <span className="tally text-late" data-live="true" />
          Overdue
        </span>
        <p className="font-display mt-1.5 text-lg leading-snug font-semibold">
          {overdue} {overdue === 1 ? "payment is" : "payments are"} late
        </p>
        <p className="text-muted-foreground mt-0.5 text-xs font-medium">Send a nudge from Payments.</p>
      </Link>
    );
  }
  if (!next) {
    return (
      <div className={cn("rounded-[18px] border-[1.5px] border-dashed p-4", className)}>
        <div className="label-caps flex items-center gap-1.5">
          <span className="tally text-muted-foreground/40" />
          Next payment
        </div>
        <p className="font-display mt-1.5 text-lg font-semibold">Nothing pending</p>
        <p className="text-muted-foreground mt-0.5 text-xs font-medium">Issue an invoice to start the clock.</p>
      </div>
    );
  }
  return (
    <Link
      href={next.href}
      onClick={onNavigate}
      className={cn("bg-mari block rounded-[18px] p-4 text-[#25170e] transition-transform hover:-translate-y-0.5", className)}
    >
      <span className="flex items-center gap-1.5 text-[0.6875rem] font-extrabold tracking-[0.07em] uppercase">
        <span className="tally" data-live={next.daysLeft <= 5 || undefined} />
        Next payment
      </span>
      <div className="figure-display mt-1.5 text-[1.6rem] leading-none">{formatINR(next.amount)}</div>
      <div className="mt-1.5 truncate text-xs font-semibold">
        {next.brand} · {formatDayShort(next.dueOn)}
        {next.daysLeft === 0 ? " · today" : next.daysLeft > 0 ? ` · in ${next.daysLeft}d` : ""}
      </div>
    </Link>
  );
}
