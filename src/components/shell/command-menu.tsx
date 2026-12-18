"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Command } from "cmdk";
import {
  Building2,
  CornerDownLeft,
  FileText,
  Handshake,
  Moon,
  Plus,
  Receipt,
  Search,
  Sun,
  Wallet,
} from "lucide-react";
import { navItems } from "@/components/nav-items";
import { Kbd } from "@/components/page-header";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { searchEverything, type SearchHit } from "@/app/(app)/shell-actions";

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable;
}

function useModKey() {
  return useSyncExternalStore(
    () => () => {},
    () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘K" : "Ctrl K"),
    () => "⌘K",
  );
}

const itemClass =
  "flex h-10 cursor-default items-center gap-3 rounded-lg px-3 text-sm text-foreground/85 outline-none select-none data-[selected=true]:bg-accent data-[selected=true]:text-foreground [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground";
const groupClass =
  "px-1 pb-1 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:text-[0.6875rem] [&_[cmdk-group-heading]]:tracking-[0.08em] [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group-heading]]:uppercase";

const HIT_ICON = { deal: Handshake, brand: Building2, invoice: FileText } as const;

/** ⌘K / Ctrl+K / "/" opens the palette; N starts a new deal. */
export function CommandMenu({ canWrite }: { canWrite: boolean }) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [, start] = useTransition();
  const modKey = useModKey();

  const run = useCallback((fn: () => void) => {
    setOpen(false);
    setQuery("");
    fn();
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (e.key === "/") {
        e.preventDefault();
        setOpen(true);
      } else if (e.key.toLowerCase() === "n" && canWrite) {
        e.preventDefault();
        router.push("/deals/new");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, canWrite]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const t = setTimeout(() => {
      start(async () => setHits(await searchEverything(q)));
    }, 180);
    return () => clearTimeout(t);
  }, [query]);
  const shownHits = query.trim().length >= 2 ? hits : [];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-muted-foreground hover:text-foreground bg-card hidden h-10 w-52 items-center gap-2 rounded-[12px] border-[1.5px] px-3 text-[0.8125rem] font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/45 min-[1600px]:flex"
      >
        <Search className="size-3.5" />
        <span className="flex-1 text-left">Search or jump to…</span>
        <Kbd>{modKey}</Kbd>
      </button>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search"
        className="border-foreground/80 bg-card hover:bg-accent grid size-10 shrink-0 place-items-center rounded-[12px] border-[1.5px] outline-none focus-visible:ring-3 focus-visible:ring-ring/45 min-[1600px]:hidden"
      >
        <Search className="size-[1.05rem]" />
      </button>

      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) setQuery("");
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="top-[12vh] max-w-[calc(100%-2rem)] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl"
        >
          <DialogTitle className="sr-only">Command menu</DialogTitle>
          <Command loop className="flex flex-col">
            <div className="flex items-center gap-3 border-b px-4">
              <Search className="text-muted-foreground size-4 shrink-0" />
              <Command.Input
                autoFocus
                value={query}
                onValueChange={setQuery}
                placeholder="Search deals, brands, invoices…"
                className="placeholder:text-muted-foreground h-13 w-full bg-transparent text-base outline-none sm:text-[0.9375rem]"
              />
              <Kbd className="hidden sm:inline-flex">Esc</Kbd>
            </div>
            <Command.List className="max-h-[min(60vh,26rem)] overflow-y-auto overscroll-contain py-1">
              <Command.Empty className="text-muted-foreground py-10 text-center text-sm">Nothing matches that.</Command.Empty>

              {shownHits.length > 0 && (
                <Command.Group heading="Results" className={groupClass}>
                  {shownHits.map((h) => {
                    const Icon = HIT_ICON[h.kind];
                    return (
                      <Command.Item
                        key={`${h.kind}:${h.id}`}
                        value={`${query} ${h.title} ${h.subtitle} ${h.id}`}
                        className={itemClass}
                        onSelect={() => run(() => router.push(h.href))}
                      >
                        <Icon />
                        <span className="min-w-0 flex-1 truncate">{h.title}</span>
                        <span className="text-muted-foreground max-w-[40%] truncate text-xs">{h.subtitle}</span>
                      </Command.Item>
                    );
                  })}
                </Command.Group>
              )}

              {canWrite && (
                <Command.Group heading="Create" className={groupClass}>
                  <Command.Item className={itemClass} onSelect={() => run(() => router.push("/deals/new"))}>
                    <Plus /> New deal
                    <Kbd className="ml-auto">N</Kbd>
                  </Command.Item>
                  <Command.Item className={itemClass} onSelect={() => run(() => router.push("/invoices/new"))}>
                    <FileText /> New invoice
                  </Command.Item>
                  <Command.Item className={itemClass} keywords={["received", "money"]} onSelect={() => run(() => router.push("/payments?record=1"))}>
                    <Wallet /> Record a payment
                  </Command.Item>
                  <Command.Item className={itemClass} onSelect={() => run(() => router.push("/brands?new=1"))}>
                    <Building2 /> Add a brand
                  </Command.Item>
                  <Command.Item className={itemClass} onSelect={() => run(() => router.push("/expenses?new=1"))}>
                    <Receipt /> Add an expense
                  </Command.Item>
                </Command.Group>
              )}

              <Command.Group heading="Go to" className={groupClass}>
                {navItems.map((item) => (
                  <Command.Item
                    key={item.href}
                    value={`Go to ${item.label}`}
                    className={itemClass}
                    onSelect={() => run(() => router.push(item.href))}
                  >
                    <item.icon /> {item.label}
                  </Command.Item>
                ))}
              </Command.Group>

              <Command.Group heading="Preferences" className={groupClass}>
                <Command.Item
                  className={itemClass}
                  keywords={["dark", "light", "mode", "theme"]}
                  onSelect={() => run(() => setTheme(resolvedTheme === "dark" ? "light" : "dark"))}
                >
                  {resolvedTheme === "dark" ? <Sun /> : <Moon />}
                  Switch to {resolvedTheme === "dark" ? "light" : "dark"} mode
                </Command.Item>
              </Command.Group>
            </Command.List>
            <div className="text-muted-foreground bg-muted/40 hidden items-center gap-4 border-t px-4 py-2.5 text-xs sm:flex">
              <span className="flex items-center gap-1.5">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd> to move
              </span>
              <span className="flex items-center gap-1.5">
                <Kbd>
                  <CornerDownLeft className="size-2.5" />
                </Kbd>{" "}
                to select
              </span>
            </div>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
