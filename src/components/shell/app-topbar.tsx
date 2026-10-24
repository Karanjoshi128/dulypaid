"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Check, ChevronsUpDown, Menu, Plus } from "lucide-react";
import { navItems, isActive } from "@/components/nav-items";
import { Logo, LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { switchWorkspace } from "@/app/(app)/shell-actions";
import { CommandMenu } from "./command-menu";
import { NavList, NextPaymentCard, UserMenu } from "./app-sidebar";
import type { ShellData } from "./types";

function MobileNav({ shell }: { shell: ShellData }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="ghost" size="icon" className="-ml-1 shell:hidden" aria-label="Open menu" />}>
        <Menu className="size-5" />
      </SheetTrigger>
      <SheetContent side="left" className="bg-canvas w-[84%] max-w-xs gap-0 overflow-y-auto p-3" showCloseButton={false}>
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <div className="flex h-10 items-center px-2">
          <Link href="/dashboard" onClick={close} aria-label="Overview">
            <Logo size={26} />
          </Link>
        </div>
        {shell.canWrite && (
          <Button render={<Link href="/deals/new" />} className="mt-4 h-10 w-full" onClick={close}>
            <Plus className="size-4" /> New deal
          </Button>
        )}
        <nav aria-label="Main" className="mt-6 shrink-0">
          <NavList unread={shell.unread} onNavigate={close} layoutGroup="mobile-nav" />
        </nav>
        <div className="min-h-6 flex-1" />
        <NextPaymentCard next={shell.nextPayment} overdue={shell.overdue} onNavigate={close} className="mb-3 shrink-0" />
        <UserMenu shell={shell} />
      </SheetContent>
    </Sheet>
  );
}

function WorkspaceSwitcher({ shell }: { shell: ShellData }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="hover:bg-accent aria-expanded:bg-accent flex h-8 max-w-[11rem] min-w-0 items-center gap-1.5 rounded-lg px-2 text-[0.8125rem] font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/30 sm:max-w-56">
        <span className="bg-brand/12 text-brand-ink grid size-5 shrink-0 place-items-center rounded-md font-mono text-[0.625rem] font-semibold uppercase">
          {shell.workspace.name.slice(0, 1)}
        </span>
        <span className="truncate">{shell.workspace.name}</span>
        <ChevronsUpDown className="text-muted-foreground size-3.5 shrink-0" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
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
              <span className="bg-muted grid size-5 shrink-0 place-items-center rounded-md font-mono text-[0.625rem] font-semibold uppercase">
                {w.name.slice(0, 1)}
              </span>
              <span className="min-w-0 flex-1 truncate">{w.name}</span>
              {w.id === shell.workspace.id && <Check className="size-3.5" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/onboarding?new=1" />}>
          <Plus /> Add a creator workspace
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppTopbar({ shell }: { shell: ShellData }) {
  const pathname = usePathname();
  const page = navItems.find((i) => isActive(pathname, i.href));
  return (
    <header className="bg-background/75 supports-backdrop-filter:bg-background/65 sticky top-0 z-30 flex h-14 shrink-0 items-center gap-1.5 border-b px-3 backdrop-blur-xl shell:px-6">
      <MobileNav shell={shell} />
      <Link href="/dashboard" className="grid size-8 shrink-0 place-items-center rounded-lg shell:hidden" aria-label="Overview">
        <LogoMark size={24} />
      </Link>

      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-[0.8125rem]">
        <WorkspaceSwitcher shell={shell} />
        {page && (
          <>
            <span aria-hidden className="text-border hidden text-lg font-light sm:block">
              /
            </span>
            <span className="hidden items-center gap-1.5 px-1 font-medium sm:flex">
              <page.icon className="text-muted-foreground size-3.5" />
              {page.label}
            </span>
          </>
        )}
      </nav>

      <div className="ml-auto flex items-center gap-1">
        <CommandMenu canWrite={shell.canWrite} />
        <Link
          href="/reminders"
          aria-label={`Reminders${shell.unread ? `, ${shell.unread} unread` : ""}`}
          className="hover:bg-accent text-muted-foreground hover:text-foreground relative grid size-9 place-items-center rounded-lg transition-colors"
        >
          <Bell className="size-[1.05rem]" />
          {shell.unread > 0 && (
            <span className="bg-late ring-background absolute top-1.5 right-1.5 size-2 rounded-full ring-2" />
          )}
        </Link>
        <ThemeToggle className="hidden sm:grid" />
        {shell.canWrite && (
          <Button render={<Link href="/deals/new" />} size="icon-sm" className="ml-1 shell:hidden" aria-label="New deal">
            <Plus className="size-4" />
          </Button>
        )}
      </div>
    </header>
  );
}
